/** Guardado compuesto: producto -> variantes -> imágenes, con reintento parcial. */

import { useCallback, useEffect, useRef } from 'react'
import { TALLAS_ALTA } from '../tallas'
import {
  apiAdmin,
  mensajeDeError,
  type CombinacionAdmin,
  type ImagenAdmin,
  type ProductoAdmin,
  type VarianteAdmin,
} from './apiAdmin'
import {
  claveCombinacion,
  type BorradorCombinacion,
  type ImagenPendiente,
} from './useProductoEditor'

export type PasoGuardado = 'producto' | 'tallas' | 'imagenes' | 'publicar'

export interface ResultadoPaso {
  paso: PasoGuardado
  recurso: string
  mensaje: string
  ok: boolean
}

/** Estado elevado a AdminApp: sobrevive al viaje al panel de rescate. */
export interface EstadoGuardado {
  guardando: boolean
  idGuardado: number | null
  publicado: boolean
  resultados: ResultadoPaso[]
  tallasPendientes: string[]
  imagenesPendientes: ImagenPendiente[]
}

export function estadoGuardadoInicial(): EstadoGuardado {
  return {
    guardando: false,
    idGuardado: null,
    publicado: false,
    resultados: [],
    tallasPendientes: [],
    imagenesPendientes: [],
  }
}

export interface ArgumentosGuardado {
  editando: ProductoAdmin | 'nuevo' | null
  payload: Record<string, unknown>
  tallas: string[]
  /** Universo del borrador: CO + literales añadidas en el editor. */
  tallasDisponibles: string[]
  combinaciones: BorradorCombinacion[]
  imagenes: ImagenPendiente[]
}

/**
 * Idempotente: consulta el estado actual antes de crear o PATCH cada talla.
 * `soloTallas` permite reintentar únicamente las que fallaron sin tocar las demás.
 * El universo por defecto sigue siendo CO para llamadas heredadas; el editor
 * siempre envía `tallasDisponibles` para incluir las literales nuevas.
 */
export async function sincronizarTallas(
  idProducto: number,
  seleccionadas: string[],
  opciones: { soloTallas?: string[]; tallasDisponibles?: string[] } = {},
): Promise<string[]> {
  const actuales = await apiAdmin<VarianteAdmin[]>(
    `/api/admin/variantes/?producto=${idProducto}`,
  )
  const porTalla = new Map(actuales.map((variante) => [variante.talla, variante]))
  const objetivo = opciones.soloTallas ?? opciones.tallasDisponibles ?? TALLAS_ALTA
  const fallos: string[] = []

  for (const talla of objetivo) {
    const marcada = seleccionadas.includes(talla)
    const existente = porTalla.get(talla)
    if (!existente) {
      if (!marcada) continue
      try {
        await apiAdmin<VarianteAdmin>('/api/admin/variantes/', {
          method: 'POST',
          body: JSON.stringify({ producto: idProducto, talla, activo: true }),
        })
      } catch {
        fallos.push(talla)
      }
      continue
    }
    if (existente.activo === marcada) continue
    try {
      await apiAdmin<VarianteAdmin>(`/api/admin/variantes/${existente.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: marcada }),
      })
    } catch {
      fallos.push(talla)
    }
  }
  return fallos
}

/**
 * Idempotente: crea, actualiza y borra combinaciones por nombre normalizado.
 * Devuelve el id real de servidor de cada combinación del borrador para poder
 * subir sus imágenes incluso cuando el producto aún no existía al elegirlas.
 */
export async function sincronizarCombinaciones(
  idProducto: number,
  combinaciones: BorradorCombinacion[],
): Promise<Map<string, number>> {
  const actuales = await apiAdmin<CombinacionAdmin[]>(
    `/api/admin/combinaciones/?producto=${idProducto}`,
  )
  const porId = new Map(actuales.map((combinacion) => [combinacion.id, combinacion]))
  const porNombre = new Map(
    actuales.map((combinacion) => [claveCombinacion(combinacion.nombre), combinacion]),
  )
  const conservadas = new Set<number>()
  const idsPorLocalId = new Map<string, number>()

  // El serializer admin sigue siendo autoridad: rechaza demover la única
  // principal. El borrador conserva el orden visual (la combinación antigua
  // puede ir delante con es_principal:false), así que se envían primero las
  // altas/promociones con es_principal:true y después el resto (demociones).
  const ordenadas = [
    ...combinaciones.filter((combinacion) => combinacion.es_principal),
    ...combinaciones.filter((combinacion) => !combinacion.es_principal),
  ]

  for (const combinacion of ordenadas) {
    const existente =
      (combinacion.id !== undefined ? porId.get(combinacion.id) : undefined) ??
      porNombre.get(claveCombinacion(combinacion.nombre))
    const cuerpo = {
      producto: idProducto,
      nombre: combinacion.nombre,
      es_principal: combinacion.es_principal,
      orden: combinacion.orden,
    }
    const guardada = existente
      ? await apiAdmin<CombinacionAdmin>(
          `/api/admin/combinaciones/${existente.id}/`,
          { method: 'PATCH', body: JSON.stringify(cuerpo) },
        )
      : await apiAdmin<CombinacionAdmin>('/api/admin/combinaciones/', {
          method: 'POST',
          body: JSON.stringify(cuerpo),
        })
    conservadas.add(guardada.id)
    idsPorLocalId.set(combinacion.localId, guardada.id)
  }

  for (const combinacion of actuales) {
    if (!conservadas.has(combinacion.id)) {
      await apiAdmin<void>(`/api/admin/combinaciones/${combinacion.id}/`, {
        method: 'DELETE',
      })
    }
  }
  return idsPorLocalId
}

interface Params {
  estado: EstadoGuardado
  onEstado: (estado: EstadoGuardado) => void
  onRecargar: (idProducto: number) => Promise<void>
  onProductoGuardado?: (idProducto: number, publicado: boolean) => void
}

export function useGuardadoProducto({
  estado,
  onEstado,
  onRecargar,
  onProductoGuardado,
}: Params) {
  const estadoRef = useRef(estado)
  const argsRef = useRef<ArgumentosGuardado | null>(null)
  /** Evita doble submit/doble clic mientras hay una petición en vuelo. */
  const enVueloRef = useRef(false)

  useEffect(() => {
    estadoRef.current = estado
  }, [estado])

  const setEstado = useCallback(
    (siguiente: EstadoGuardado) => {
      estadoRef.current = siguiente
      onEstado(siguiente)
    },
    [onEstado],
  )

  const ejecutar = useCallback(
    async (args: ArgumentosGuardado, esReintento: boolean): Promise<boolean> => {
      argsRef.current = args
      const base = estadoRef.current
      const resultados: ResultadoPaso[] = []
      // Upsert: reutiliza el id ya creado aunque el guardado no sea un reintento.
      // Así un second click o un guardado posterior nunca crea otro producto.
      let id = base.idGuardado
      let publicado = base.publicado
      let tallasPendientes: string[] = []
      let imagenesPendientes: ImagenPendiente[] = []
      setEstado({
        ...base,
        guardando: true,
        resultados: [],
        tallasPendientes: [],
        imagenesPendientes: [],
      })

      if (!id) {
        if (!args.editando) {
          setEstado({
            ...estadoRef.current,
            guardando: false,
            resultados: [
              {
                paso: 'producto',
                recurso: 'producto',
                mensaje: 'No hay un producto seleccionado.',
                ok: false,
              },
            ],
          })
          return false
        }
        const cuerpo = {
          ...args.payload,
          activo: args.editando === 'nuevo' ? false : args.payload.activo,
        }
        try {
          const guardado =
            args.editando === 'nuevo'
              ? await apiAdmin<ProductoAdmin>('/api/admin/productos/', {
                  method: 'POST',
                  body: JSON.stringify(cuerpo),
                })
              : await apiAdmin<ProductoAdmin>(
                  `/api/admin/productos/${args.editando.id}/`,
                  { method: 'PATCH', body: JSON.stringify(cuerpo) },
                )
          id = guardado.id
          publicado = guardado.activo
          resultados.push({
            paso: 'producto',
            recurso: guardado.nombre,
            mensaje: 'Producto guardado como borrador.',
            ok: true,
          })
        } catch (fallo) {
          setEstado({
            ...estadoRef.current,
            guardando: false,
            resultados: [
              {
                paso: 'producto',
                recurso: 'producto',
                mensaje: mensajeDeError(fallo),
                ok: false,
              },
            ],
          })
          return false
        }
      }

      let idsCombinaciones = new Map<string, number>()
      if (args.combinaciones.length > 0) {
        try {
          idsCombinaciones = await sincronizarCombinaciones(id, args.combinaciones)
          if (!esReintento) {
            resultados.push({
              paso: 'producto',
              recurso: `${args.combinaciones.length} combinación(es)`,
              mensaje: 'Combinaciones de color sincronizadas.',
              ok: true,
            })
          }
        } catch (fallo) {
          setEstado({
            ...estadoRef.current,
            guardando: false,
            idGuardado: id,
            publicado,
            resultados: [
              ...resultados,
              {
                paso: 'producto',
                recurso: 'combinaciones de color',
                mensaje: `No se pudieron guardar las combinaciones. ${mensajeDeError(fallo)}`,
                ok: false,
              },
            ],
            tallasPendientes,
            imagenesPendientes,
          })
          return false
        }
      }

      const soloTallas = esReintento ? base.tallasPendientes : undefined
      if (!esReintento || (soloTallas && soloTallas.length > 0)) {
        try {
          const fallos = await sincronizarTallas(id, args.tallas, {
            ...(soloTallas ? { soloTallas } : {}),
            tallasDisponibles: args.tallasDisponibles,
          })
          tallasPendientes = fallos
          if (fallos.length > 0) {
            resultados.push({
              paso: 'tallas',
              recurso: fallos.join(', '),
              mensaje: 'No se pudieron actualizar estas tallas.',
              ok: false,
            })
          } else if (!esReintento && args.tallas.length > 0) {
            resultados.push({
              paso: 'tallas',
              recurso: `${args.tallas.length} talla(s)`,
              mensaje: 'Tallas sincronizadas.',
              ok: true,
            })
          }
        } catch (fallo) {
          tallasPendientes = esReintento
            ? (soloTallas ?? [])
            : [
                ...(args.tallasDisponibles.length > 0
                  ? args.tallasDisponibles
                  : TALLAS_ALTA),
              ]
          resultados.push({
            paso: 'tallas',
            recurso: tallasPendientes.join(', ') || 'consulta de tallas',
            mensaje: `No se pudo consultar el estado de las tallas. ${mensajeDeError(fallo)}`,
            ok: false,
          })
        }
      }

      const aSubir = esReintento
        ? base.imagenesPendientes.filter((imagen) => imagen.id === undefined)
        : args.imagenes.filter((imagen) => imagen.id === undefined)
      for (const imagen of aSubir) {
        const combinacionId =
          idsCombinaciones.get(imagen.combinacionLocalId) ??
          args.combinaciones.find(
            (combinacion) => combinacion.localId === imagen.combinacionLocalId,
          )?.id
        if (combinacionId === undefined) {
          imagenesPendientes.push(imagen)
          resultados.push({
            paso: 'imagenes',
            recurso: imagen.archivo.name,
            mensaje: 'No se pudo resolver la combinación de color de esta imagen.',
            ok: false,
          })
          continue
        }
        const datos = new FormData()
        datos.append('producto', String(id))
        datos.append('combinacion', String(combinacionId))
        datos.append('archivo', imagen.archivo)
        datos.append('texto_alternativo', imagen.texto_alternativo)
        datos.append('orden', String(imagen.orden))
        datos.append('es_principal', imagen.es_principal ? 'true' : 'false')
        try {
          const creada = await apiAdmin<ImagenAdmin>('/api/admin/imagenes/', {
            method: 'POST',
            body: datos,
          })
          imagen.id = creada.id
          resultados.push({
            paso: 'imagenes',
            recurso: imagen.archivo.name,
            mensaje: 'Imagen guardada.',
            ok: true,
          })
        } catch (fallo) {
          imagenesPendientes.push(imagen)
          resultados.push({
            paso: 'imagenes',
            recurso: imagen.archivo.name,
            mensaje: `No se pudo subir la imagen. ${mensajeDeError(fallo)}`,
            ok: false,
          })
        }
      }

      try {
        await onRecargar(id)
      } catch {
        // La recarga es informativa: el guardado parcial ya quedó registrado.
      }
      setEstado({
        guardando: false,
        idGuardado: id,
        publicado,
        resultados,
        tallasPendientes,
        imagenesPendientes,
      })
      onProductoGuardado?.(id, publicado)
      return !resultados.some((resultado) => !resultado.ok)
    },
    [onProductoGuardado, onRecargar, setEstado],
  )

  const publicarInterno = useCallback(
    async (idProducto: number): Promise<boolean> => {
      const base = estadoRef.current
      setEstado({ ...base, guardando: true })
      try {
        const producto = await apiAdmin<ProductoAdmin>(
          `/api/admin/productos/${idProducto}/`,
          { method: 'PATCH', body: JSON.stringify({ activo: true }) },
        )
        const resultados = [
          ...estadoRef.current.resultados.filter(
            (resultado) => resultado.paso !== 'publicar',
          ),
          {
            paso: 'publicar' as const,
            recurso: producto.nombre,
            mensaje: 'Producto publicado en el catálogo.',
            ok: true,
          },
        ]
        try {
          await onRecargar(idProducto)
        } catch {
          // El resultado de la publicación es autoritativo.
        }
        setEstado({
          ...estadoRef.current,
          guardando: false,
          idGuardado: idProducto,
          publicado: true,
          resultados,
        })
        onProductoGuardado?.(idProducto, true)
        return !resultados.some((resultado) => !resultado.ok)
      } catch (fallo) {
        setEstado({
          ...estadoRef.current,
          guardando: false,
          resultados: [
            ...estadoRef.current.resultados.filter(
              (resultado) => resultado.paso !== 'publicar',
            ),
            {
              paso: 'publicar',
              recurso: String(idProducto),
              mensaje: `No se pudo publicar el producto. ${mensajeDeError(fallo)}`,
              ok: false,
            },
          ],
        })
        return false
      }
    },
    [onProductoGuardado, onRecargar, setEstado],
  )

  const guardar = useCallback(
    async (args: ArgumentosGuardado): Promise<boolean> => {
      if (enVueloRef.current) return false
      enVueloRef.current = true
      try {
        return await ejecutar(args, false)
      } finally {
        enVueloRef.current = false
      }
    },
    [ejecutar],
  )

  const publicar = useCallback(
    async (idProducto: number): Promise<boolean> => {
      if (enVueloRef.current) return false
      enVueloRef.current = true
      try {
        return await publicarInterno(idProducto)
      } finally {
        enVueloRef.current = false
      }
    },
    [publicarInterno],
  )

  const reintentar = useCallback(
    async (
      pendientes: PasoGuardado[],
      argsActuales?: ArgumentosGuardado,
    ): Promise<boolean> => {
      if (enVueloRef.current) return false
      enVueloRef.current = true
      try {
        const args = argsActuales ?? argsRef.current
        const base = estadoRef.current
        if (!args) return false
        let correcto = true
        if (!base.idGuardado || pendientes.includes('producto')) {
          correcto = await ejecutar(args, false)
        } else if (pendientes.includes('tallas') || pendientes.includes('imagenes')) {
          correcto = await ejecutar(args, true)
        }
        if (
          pendientes.includes('publicar') &&
          estadoRef.current.idGuardado &&
          !estadoRef.current.publicado
        ) {
          const publicadoCorrecto = await publicarInterno(estadoRef.current.idGuardado)
          correcto = correcto && publicadoCorrecto
        }
        return correcto && !estadoRef.current.resultados.some((resultado) => !resultado.ok)
      } finally {
        enVueloRef.current = false
      }
    },
    [ejecutar, publicarInterno],
  )

  const limpiar = useCallback(() => {
    argsRef.current = null
    setEstado(estadoGuardadoInicial())
  }, [setEstado])

  const pendientes = estado.resultados
    .filter((resultado) => !resultado.ok)
    .map((resultado) => resultado.paso)
    .filter((paso, indice, lista) => lista.indexOf(paso) === indice)

  return { estado, guardar, reintentar, publicar, limpiar, pendientes }
}
