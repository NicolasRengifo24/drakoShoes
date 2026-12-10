import { useEffect, useMemo, useState } from 'react'
import { esAbort, obtenerProducto } from '../api'
import { hexColor } from '../colores'
import { formatearPrecio } from '../formato'
import { manejarClickEnlace, type Navegar } from '../navegacion'
import { ETIQUETA_ESTILO } from '../types'
import type { CombinacionColorDetalle, ProductoDetalle } from '../types'
import { ErrorState } from './Estados'
import { SelectorTalla } from './SelectorTalla'
import { WhatsappCta } from './WhatsappCta'

function colorDe(nombre: string): string {
  return hexColor(nombre) ?? '#8a8a8a'
}

function normalizarCombinaciones(producto: ProductoDetalle): CombinacionColorDetalle[] {
  const combinaciones = (producto.combinaciones ?? []).map((combinacion) => ({
    ...combinacion,
    imagenes: [...(combinacion.imagenes ?? [])].sort((a, b) => a.orden - b.orden),
  }))
  if (combinaciones.length > 0) return combinaciones
  const nombre = producto.color_nombre || 'Color'
  return [
    {
      id: -1,
      nombre,
      es_principal: true,
      imagenes: [...(producto.imagenes ?? [])].sort((a, b) => a.orden - b.orden),
    },
  ]
}

function indiceInicial(combinaciones: CombinacionColorDetalle[]): number {
  const indice = combinaciones.findIndex((combinacion) => combinacion.es_principal)
  return indice >= 0 ? indice : 0
}

export function ProductoDetailPage({
  slug,
  navegar,
}: {
  slug: string
  navegar: Navegar
}) {
  const [producto, setProducto] = useState<ProductoDetalle | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  const [indiceImagen, setIndiceImagen] = useState(0)
  const [tallaSeleccionada, setTallaSeleccionada] = useState('')
  const [combinacionId, setCombinacionId] = useState<number | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    obtenerProducto(slug, controller.signal)
      .then((detalle) => {
        setProducto(detalle)
        const combinaciones = normalizarCombinaciones(detalle)
        const combinacion = combinaciones[indiceInicial(combinaciones)]
        setCombinacionId(combinacion?.id ?? null)
        const imagenes = combinacion?.imagenes ?? []
        const principal = imagenes.findIndex((imagen) => imagen.es_principal)
        setIndiceImagen(Math.max(0, principal))
      })
      .catch((causa: unknown) => {
        if (esAbort(causa)) return
        setError(causa instanceof Error ? causa.message : 'Error desconocido.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false)
      })

    return () => controller.abort()
  }, [slug, intento])

  const combinaciones = useMemo(
    () => (producto ? normalizarCombinaciones(producto) : []),
    [producto],
  )
  const combinacionActual = useMemo(() => {
    if (combinaciones.length === 0) return null
    return (
      combinaciones.find((combinacion) => combinacion.id === combinacionId) ??
      combinaciones[indiceInicial(combinaciones)]
    )
  }, [combinaciones, combinacionId])
  const imagenes = combinacionActual?.imagenes ?? []

  if (cargando) {
    return (
      <main id="contenido" className="detalle">
        <p className="estado__titulo" role="status">
          Cargando producto…
        </p>
      </main>
    )
  }

  if (error || !producto) {
    return (
      <main id="contenido" className="detalle">
        <ErrorState
          titulo="No pudimos cargar este producto"
          mensaje={error ?? 'Producto no disponible.'}
          onReintentar={() => {
            setCargando(true)
            setError(null)
            setIntento((valor) => valor + 1)
          }}
        />
      </main>
    )
  }

  const imagenActual = imagenes[indiceImagen] ?? imagenes[0]
  const urlImagen = imagenActual?.url ?? null
  const nombreColor = combinacionActual?.nombre ?? producto.color_nombre
  const altImagen =
    imagenActual?.texto_alternativo ||
    (nombreColor ? `${producto.nombre} en ${nombreColor}` : producto.nombre)

  function seleccionarCombinacion(id: number): void {
    const siguiente = combinaciones.find((combinacion) => combinacion.id === id)
    setCombinacionId(id)
    const siguientesImagenes = siguiente?.imagenes ?? []
    const principal = siguientesImagenes.findIndex((imagen) => imagen.es_principal)
    setIndiceImagen(Math.max(0, principal))
  }

  return (
    <main id="contenido" className="detalle">
      <nav className="breadcrumb" aria-label="Ruta de navegación">
        <ol>
          <li>
            <a
              href="/"
              onClick={(event) => manejarClickEnlace(event, '/', navegar)}
            >
              Catálogo
            </a>
          </li>
          <li aria-current="page">{producto.nombre}</li>
        </ol>
      </nav>

      <div className="detalle__layout">
        <section className="galeria" aria-label="Imágenes del producto">
          <div className="galeria__principal">
            {urlImagen ? (
              <img src={urlImagen} alt={altImagen} />
            ) : (
              <p className="galeria__sin-imagen">Sin imágenes publicadas</p>
            )}
          </div>
          {imagenes.length > 1 && (
            <ul className="galeria__thumbs">
              {imagenes.map((imagen, indice) => (
                <li key={imagen.id ?? indice}>
                  <button
                    type="button"
                    className="galeria__thumb"
                    aria-pressed={indice === indiceImagen}
                    aria-label={`Ver imagen ${indice + 1}: ${imagen.texto_alternativo}`}
                    onClick={() => setIndiceImagen(indice)}
                  >
                    <img src={imagen.url} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="detalle__info">
          <p className="detalle__estilo">{ETIQUETA_ESTILO[producto.estilo]}</p>
          <h1>{producto.nombre}</h1>
          <p className="detalle__precio">{formatearPrecio(producto.precio_cop)}</p>

          <p className="detalle__color">
            <span
              className="color-dot"
              style={{ backgroundColor: colorDe(nombreColor) }}
              aria-hidden="true"
            />
            {nombreColor}
            {combinacionActual?.es_principal ? (
              <span className="admin-nota"> (combinación principal)</span>
            ) : null}
          </p>

          <fieldset className="selector-color">
            <legend>Combinación de color</legend>
            <div className="selector-color__opciones">
              {combinaciones.map((combinacion) => (
                <label
                  key={combinacion.id}
                  className="selector-color__opcion"
                  title={combinacion.nombre}
                >
                  <input
                    type="radio"
                    name="color-producto"
                    value={combinacion.id}
                    checked={combinacionActual?.id === combinacion.id}
                    onChange={() => seleccionarCombinacion(combinacion.id)}
                  />
                  <span
                    className="color-dot"
                    style={{ backgroundColor: colorDe(combinacion.nombre) }}
                    aria-hidden="true"
                  />
                  <span>{combinacion.nombre}</span>
                </label>
              ))}
            </div>
            <p className="admin-nota">Selecciona la combinación para ver sus fotos y consultarla por WhatsApp.</p>
          </fieldset>

          {producto.tipo_producto && (
            <p className="detalle__tipo">Tipo: {producto.tipo_producto.nombre}</p>
          )}

          {producto.descripcion && (
            <p className="detalle__descripcion">{producto.descripcion}</p>
          )}

          <SelectorTalla
            tallas={producto.tallas}
            escala={producto.escala_talla}
            seleccionada={tallaSeleccionada}
            onChange={setTallaSeleccionada}
          />

          <WhatsappCta
            nombre={producto.nombre}
            color={nombreColor}
            talla={tallaSeleccionada}
          />
        </section>
      </div>
    </main>
  )
}
