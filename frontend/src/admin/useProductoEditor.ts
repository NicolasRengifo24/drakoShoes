/** Estado del borrador del dashboard de productos (en memoria, nunca en storage). */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { TALLAS_ALTA, TALLAS_CO, TALLAS_US } from '../tallas'
import type { EstiloProducto } from '../types'
import {
  apiAdmin,
  mensajeDeError,
  type CombinacionAdmin,
  type ImagenAdmin,
  type ProductoAdmin,
  type TipoProductoAdmin,
  type VarianteAdmin,
} from './apiAdmin'

/** Combinación en el borrador: `id` ausente = aún no existe en servidor. */
export interface BorradorCombinacion {
  localId: string
  id?: number
  nombre: string
  es_principal: boolean
  orden: number
}

export interface ResultadoCombinacion {
  ok: boolean
  mensaje: string
  localId?: string
}

export interface FormularioProducto {
  tipo_producto: string
  nombre: string
  descripcion: string
  genero: string
  estilo: EstiloProducto
  escala_talla: string
  precio_cop: string
  /** Una principal y etiquetas libres; nunca columnas de color en Producto. */
  combinaciones: BorradorCombinacion[]
  /** En alta se fuerza a false; en edición se respeta el checkbox existente. */
  activo: boolean
  /** Tallas CO del alta más literales creadas en el borrador; US/Otra siguen aparte. */
  tallasSeleccionadas: string[]
  /** Literales del borrador, nunca constantes compartidas ni catálogo global. */
  tallasPersonalizadas: string[]
}

export interface ResultadoAltaTalla {
  ok: boolean
  mensaje: string
  talla?: string
}

/** Comparación insensible a mayúsculas y espacios, espejo del `iexact` de DRF. */
function claveTalla(talla: string): string {
  return normalizarTalla(talla).replace(/\s/g, '').toLowerCase()
}

function normalizarTalla(talla: string): string {
  return talla.trim().replace(/\s+/g, ' ')
}

function esTallaEstandar(talla: string): boolean {
  const clave = claveTalla(talla)
  return [...TALLAS_CO, ...TALLAS_US].some((valor) => claveTalla(valor) === clave)
}

/** Trim + colapsar espacios, espejo del `clean()` de `CombinacionColor`. */
function normalizarCombinacion(valor: string): string {
  return (valor ?? '').trim().replace(/\s+/g, ' ')
}

/** Comparación insensible a mayúsculas, espejo del constraint `Lower(nombre)`. */
export function claveCombinacion(valor: string): string {
  return normalizarCombinacion(valor).toLowerCase()
}

/** Devuelve una copia: las constantes de `tallas.ts` nunca se mutan. */
export function tallasDisponiblesDesde(personalizadas: string[]): string[] {
  const disponibles = [...TALLAS_ALTA]
  const vistas = new Set(disponibles.map(claveTalla))
  for (const literal of personalizadas) {
    const talla = normalizarTalla(literal)
    const clave = claveTalla(talla)
    if (!talla || vistas.has(clave)) continue
    vistas.add(clave)
    disponibles.push(talla)
  }
  return disponibles
}

export interface BorradorProducto {
  form: FormularioProducto
  editando: ProductoAdmin | 'nuevo' | null
}

export interface ImagenPendiente {
  archivo: File
  texto_alternativo: string
  orden: number
  es_principal: boolean
  /** Clave estable del borrador: permite reintentar aunque cambie el id del servidor. */
  combinacionLocalId: string
  /** Respaldo por nombre normalizado si la combinación ya se guardó en otro intento. */
  combinacionNombre: string
  /** Se asigna cuando la subida parcial ya se completó. */
  id?: number
}

export function formularioVacio(tipos: TipoProductoAdmin[]): FormularioProducto {
  const preferido = tipos.find((tipo) => tipo.slug === 'zapatillas') ?? tipos[0]
  return {
    tipo_producto: preferido ? String(preferido.id) : '',
    nombre: '',
    descripcion: '',
    genero: 'UNISEX',
    estilo: 'CASUAL',
    escala_talla: 'CO',
    precio_cop: '',
    combinaciones: [
      { localId: 'combinacion-1', nombre: '', es_principal: true, orden: 0 },
    ],
    activo: false,
    tallasSeleccionadas: [],
    tallasPersonalizadas: [],
  }
}

export function formularioDesde(
  producto: ProductoAdmin,
  variantes: VarianteAdmin[],
): FormularioProducto {
  const activas = variantes.filter((variante) => variante.activo)
  const tallasPersonalizadas = tallasDisponiblesDesde(
    activas
      .filter((variante) => !esTallaEstandar(variante.talla))
      .map((variante) => normalizarTalla(variante.talla)),
  ).filter((talla) => !TALLAS_CO.some((valor) => claveTalla(valor) === claveTalla(talla)))
  const tallasDisponibles = tallasDisponiblesDesde(tallasPersonalizadas)
  const tallasSeleccionadas = tallasDisponibles.filter((talla) =>
    activas.some((variante) => claveTalla(variante.talla) === claveTalla(talla)),
  )
  const combinacionesGuardadas: CombinacionAdmin[] = producto.combinaciones ?? []
  const combinaciones: BorradorCombinacion[] = combinacionesGuardadas.length
    ? combinacionesGuardadas.map((combinacion, indice) => ({
        localId: `guardada-${combinacion.id}`,
        id: combinacion.id,
        nombre: combinacion.nombre,
        es_principal: combinacion.es_principal,
        orden: combinacion.orden ?? indice,
      }))
    : [{ localId: 'combinacion-1', nombre: '', es_principal: true, orden: 0 }]

  return {
    tipo_producto: String(producto.tipo_producto),
    nombre: producto.nombre,
    descripcion: producto.descripcion ?? '',
    genero: producto.genero,
    estilo: producto.estilo,
    escala_talla: producto.escala_talla,
    precio_cop: String(producto.precio_cop),
    combinaciones,
    activo: producto.activo,
    tallasSeleccionadas,
    tallasPersonalizadas,
  }
}

interface Params {
  borrador: BorradorProducto | null
  onBorrador: (borrador: BorradorProducto | null) => void
}

/** Carga catálogos y mantiene el formulario elevado a AdminApp. */
export function useProductoEditor({ borrador, onBorrador }: Params) {
  const [productos, setProductos] = useState<ProductoAdmin[]>([])
  const [tipos, setTipos] = useState<TipoProductoAdmin[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [variantes, setVariantes] = useState<VarianteAdmin[]>([])
  const [combinaciones, setCombinaciones] = useState<CombinacionAdmin[]>([])
  const [imagenes, setImagenes] = useState<ImagenAdmin[]>([])
  const [cargandoEditor, setCargandoEditor] = useState(false)

  const form = borrador?.form ?? formularioVacio([])
  const editando = borrador?.editando ?? null
  const tallasDisponibles = useMemo(
    () => tallasDisponiblesDesde(form.tallasPersonalizadas),
    [form.tallasPersonalizadas],
  )

  const cargar = useCallback(async () => {
    try {
      const [lista, listaTipos] = await Promise.all([
        apiAdmin<ProductoAdmin[]>('/api/admin/productos/'),
        apiAdmin<TipoProductoAdmin[]>('/api/admin/tipos-producto/'),
      ])
      setProductos(lista)
      setTipos(listaTipos)
    } catch (fallo) {
      setError(`No se pudo cargar el panel: ${mensajeDeError(fallo)}`)
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    // Carga asíncrona intencional: los setState de cargar ocurren tras await.
    // oxlint-disable-next-line react/set-state-in-effect
    void cargar()
  }, [cargar])

  const recargarEditor = useCallback(async (idProducto: number) => {
    const [listaVariantes, listaCombinaciones, listaImagenes] = await Promise.all([
      apiAdmin<VarianteAdmin[]>(`/api/admin/variantes/?producto=${idProducto}`),
      apiAdmin<CombinacionAdmin[]>(`/api/admin/combinaciones/?producto=${idProducto}`),
      apiAdmin<ImagenAdmin[]>(`/api/admin/imagenes/?producto=${idProducto}`),
    ])
    setVariantes(listaVariantes)
    setCombinaciones(listaCombinaciones)
    setImagenes(listaImagenes)
  }, [])

  const empezarNuevo = useCallback(() => {
    setError('')
    setVariantes([])
    setCombinaciones([])
    setImagenes([])
    onBorrador({ editando: 'nuevo', form: formularioVacio(tipos) })
  }, [tipos, onBorrador])

  const empezarEdicion = useCallback(
    async (producto: ProductoAdmin) => {
      setError('')
      setCargandoEditor(true)
      try {
        const [listaVariantes, listaCombinaciones, listaImagenes] = await Promise.all([
          apiAdmin<VarianteAdmin[]>(`/api/admin/variantes/?producto=${producto.id}`),
          apiAdmin<CombinacionAdmin[]>(
            `/api/admin/combinaciones/?producto=${producto.id}`,
          ),
          apiAdmin<ImagenAdmin[]>(`/api/admin/imagenes/?producto=${producto.id}`),
        ])
        setVariantes(listaVariantes)
        setCombinaciones(listaCombinaciones)
        setImagenes(listaImagenes)
        onBorrador({
          editando: producto,
          form: formularioDesde(
            { ...producto, combinaciones: listaCombinaciones },
            listaVariantes,
          ),
        })
      } catch (fallo) {
        setError(
          `No se pudieron cargar combinaciones, tallas o imágenes: ${mensajeDeError(fallo)}`,
        )
      } finally {
        setCargandoEditor(false)
      }
    },
    [onBorrador],
  )

  const actualizar = useCallback(
    (clave: keyof FormularioProducto, valor: string | boolean) => {
      if (!borrador) return
      onBorrador({
        ...borrador,
        form: { ...borrador.form, [clave]: valor },
      })
    },
    [borrador, onBorrador],
  )

  const alternarTalla = useCallback(
    (talla: string, marcada: boolean) => {
      if (!borrador) return
      const clave = claveTalla(talla)
      const sinDuplicados = borrador.form.tallasSeleccionadas.filter(
        (valor) => claveTalla(valor) !== clave,
      )
      const seleccionadas = marcada ? [...sinDuplicados, talla] : sinDuplicados
      onBorrador({
        ...borrador,
        form: { ...borrador.form, tallasSeleccionadas: seleccionadas },
      })
    },
    [borrador, onBorrador],
  )

  const marcarTodas = useCallback(() => {
    if (!borrador) return
    const disponibles = tallasDisponiblesDesde(borrador.form.tallasPersonalizadas)
    onBorrador({
      ...borrador,
      form: { ...borrador.form, tallasSeleccionadas: disponibles },
    })
  }, [borrador, onBorrador])

  const anadirTallaPersonalizada = useCallback(
    (valor: string): ResultadoAltaTalla => {
      if (!borrador) {
        return { ok: false, mensaje: 'Abre un producto antes de añadir tallas.' }
      }
      const talla = normalizarTalla(valor)
      if (!talla) {
        return { ok: false, mensaje: 'Escribe la talla antes de añadirla.' }
      }
      if (talla.length > 20) {
        return { ok: false, mensaje: 'La talla no puede superar los 20 caracteres.' }
      }
      const clave = claveTalla(talla)
      if (
        esTallaEstandar(talla) ||
        borrador.form.tallasPersonalizadas.some(
          (literal) => claveTalla(literal) === clave,
        )
      ) {
        return { ok: false, mensaje: `La talla "${talla}" ya existe.` }
      }
      const personalizadas = [...borrador.form.tallasPersonalizadas, talla]
      const tallas = tallasDisponiblesDesde(personalizadas).filter(
        (valor) => !TALLAS_CO.some((estandar) => claveTalla(estandar) === claveTalla(valor)),
      )
      const seleccionadas = borrador.form.tallasSeleccionadas.some(
        (valor) => claveTalla(valor) === clave,
      )
        ? borrador.form.tallasSeleccionadas
        : [...borrador.form.tallasSeleccionadas, talla]
      onBorrador({
        ...borrador,
        form: {
          ...borrador.form,
          tallasPersonalizadas: tallas,
          tallasSeleccionadas: seleccionadas,
        },
      })
      return { ok: true, mensaje: `Talla "${talla}" añadida y seleccionada.`, talla }
    },
    [borrador, onBorrador],
  )

  const quitarTallaPersonalizada = useCallback(
    (talla: string): void => {
      if (!borrador) return
      const clave = claveTalla(talla)
      onBorrador({
        ...borrador,
        form: {
          ...borrador.form,
          tallasPersonalizadas: borrador.form.tallasPersonalizadas.filter(
            (valor) => claveTalla(valor) !== clave,
          ),
          tallasSeleccionadas: borrador.form.tallasSeleccionadas.filter(
            (valor) => claveTalla(valor) !== clave,
          ),
        },
      })
    },
    [borrador, onBorrador],
  )

  const anadirCombinacion = useCallback(
    (valor: string): ResultadoCombinacion => {
      if (!borrador) {
        return { ok: false, mensaje: 'Abre un producto antes de añadir colores.' }
      }
      const nombre = normalizarCombinacion(valor)
      if (!nombre) return { ok: false, mensaje: 'Escribe el nombre de la combinación.' }
      if (nombre.length > 60) {
        return { ok: false, mensaje: 'La combinación no puede superar los 60 caracteres.' }
      }
      if (
        borrador.form.combinaciones.some(
          (combinacion) => claveCombinacion(combinacion.nombre) === claveCombinacion(nombre),
        )
      ) {
        return { ok: false, mensaje: `La combinación "${nombre}" ya existe.` }
      }
      const hayPrincipal = borrador.form.combinaciones.some(
        (combinacion) => combinacion.es_principal,
      )
      const localId = `combinacion-${Date.now()}`
      const orden =
        borrador.form.combinaciones.reduce((maximo, actual) => Math.max(maximo, actual.orden), 0) + 1
      onBorrador({
        ...borrador,
        form: {
          ...borrador.form,
          combinaciones: [
            ...borrador.form.combinaciones,
            { localId, nombre, es_principal: !hayPrincipal, orden },
          ],
        },
      })
      return {
        ok: true,
        mensaje: `Combinación "${nombre}" añadida.`,
        localId,
      }
    },
    [borrador, onBorrador],
  )

  const actualizarCombinacion = useCallback(
    (
      localId: string,
      cambios: Partial<Pick<BorradorCombinacion, 'nombre' | 'es_principal' | 'orden'>>,
    ): ResultadoCombinacion => {
      if (!borrador) {
        return { ok: false, mensaje: 'Abre un producto antes de editar colores.' }
      }
      const actuales = borrador.form.combinaciones
      const objetivo = actuales.find((combinacion) => combinacion.localId === localId)
      if (!objetivo) return { ok: false, mensaje: 'No se encontró la combinación.' }

      let nombre = objetivo.nombre
      if (cambios.nombre !== undefined) {
        nombre = normalizarCombinacion(cambios.nombre)
        if (!nombre) return { ok: false, mensaje: 'Escribe el nombre de la combinación.' }
        if (nombre.length > 60) {
          return { ok: false, mensaje: 'La combinación no puede superar los 60 caracteres.' }
        }
        if (
          actuales.some(
            (combinacion) =>
              combinacion.localId !== localId &&
              claveCombinacion(combinacion.nombre) === claveCombinacion(nombre),
          )
        ) {
          return { ok: false, mensaje: `La combinación "${nombre}" ya existe.` }
        }
      }

      const esPrincipal =
        cambios.es_principal !== undefined ? cambios.es_principal : objetivo.es_principal
      if (
        !esPrincipal &&
        !actuales.some(
          (combinacion) =>
            combinacion.localId !== localId && combinacion.es_principal,
        )
      ) {
        return {
          ok: false,
          mensaje: 'Debe quedar una combinación principal por producto.',
        }
      }

      const combinaciones = actuales.map((combinacion) => {
        if (combinacion.localId === localId) {
          return { ...combinacion, ...cambios, nombre, es_principal: esPrincipal }
        }
        if (esPrincipal && combinacion.es_principal) {
          return { ...combinacion, es_principal: false }
        }
        return combinacion
      })
      onBorrador({ ...borrador, form: { ...borrador.form, combinaciones } })
      return { ok: true, mensaje: `Combinación "${nombre}" actualizada.`, localId }
    },
    [borrador, onBorrador],
  )

  const moverCombinacion = useCallback(
    (localId: string, direccion: -1 | 1): void => {
      if (!borrador) return
      const actuales = [...borrador.form.combinaciones].sort((a, b) => a.orden - b.orden)
      const indice = actuales.findIndex((combinacion) => combinacion.localId === localId)
      const destino = indice + direccion
      if (indice < 0 || destino < 0 || destino >= actuales.length) return
      const [movida] = actuales.splice(indice, 1)
      actuales.splice(destino, 0, movida)
      const combinaciones = actuales.map((combinacion, orden) => ({ ...combinacion, orden }))
      onBorrador({ ...borrador, form: { ...borrador.form, combinaciones } })
    },
    [borrador, onBorrador],
  )

  const quitarCombinacion = useCallback(
    (localId: string): ResultadoCombinacion => {
      if (!borrador) {
        return { ok: false, mensaje: 'Abre un producto antes de quitar colores.' }
      }
      const actuales = borrador.form.combinaciones
      if (actuales.length <= 1) {
        return { ok: false, mensaje: 'El producto debe tener al menos una combinación.' }
      }
      const objetivo = actuales.find((combinacion) => combinacion.localId === localId)
      if (!objetivo) return { ok: false, mensaje: 'No se encontró la combinación.' }
      const restantes = actuales
        .filter((combinacion) => combinacion.localId !== localId)
        .map((combinacion, indice) => ({ ...combinacion, orden: indice }))
      if (!restantes.some((combinacion) => combinacion.es_principal)) {
        restantes[0] = { ...restantes[0], es_principal: true }
      }
      onBorrador({
        ...borrador,
        form: { ...borrador.form, combinaciones: restantes },
      })
      return { ok: true, mensaje: `Combinación "${objetivo.nombre}" quitada del borrador.` }
    },
    [borrador, onBorrador],
  )

  const cerrar = useCallback(() => onBorrador(null), [onBorrador])

  async function eliminar(producto: ProductoAdmin): Promise<void> {
    if (!window.confirm(`¿Eliminar "${producto.nombre}"? Esta acción no se puede deshacer.`)) {
      return
    }
    setError('')
    try {
      await apiAdmin<void>(`/api/admin/productos/${producto.id}/`, { method: 'DELETE' })
      await cargar()
    } catch (fallo) {
      setError(mensajeDeError(fallo))
    }
  }

  return {
    productos,
    tipos,
    cargando,
    cargandoEditor,
    error,
    setError,
    form,
    tallasDisponibles,
    editando,
    variantes,
    combinaciones,
    imagenes,
    setVariantes,
    setCombinaciones,
    setImagenes,
    cargar,
    recargarEditor,
    empezarNuevo,
    empezarEdicion,
    actualizar,
    alternarTalla,
    marcarTodas,
    anadirTallaPersonalizada,
    quitarTallaPersonalizada,
    anadirCombinacion,
    actualizarCombinacion,
    moverCombinacion,
    quitarCombinacion,
    cerrar,
    eliminar,
  }
}
