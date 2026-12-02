import { useEffect, useMemo, useState } from 'react'
import { esAbort, obtenerProducto } from '../api'
import { hexColor } from '../colores'
import { formatearPrecio } from '../formato'
import { manejarClickEnlace, type Navegar } from '../navegacion'
import { ETIQUETA_ESTILO } from '../types'
import type { ProductoDetalle } from '../types'
import { ErrorState } from './Estados'
import { SelectorTalla } from './SelectorTalla'
import { WhatsappCta } from './WhatsappCta'

function colorDe(nombre: string): string {
  return hexColor(nombre) ?? '#3E696D'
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
  const [colorSeleccionado, setColorSeleccionado] = useState('')

  // Con `key={slug}` en App, un cambio de producto remonta el componente y
  // los estados iniciales ya son limpios.
  useEffect(() => {
    const controller = new AbortController()

    obtenerProducto(slug, controller.signal)
      .then((detalle) => {
        setProducto(detalle)
        setColorSeleccionado(detalle.color_nombre)
        const principal = detalle.imagenes.findIndex((imagen) => imagen.es_principal)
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

  const imagenes = useMemo(
    () =>
      [...(producto?.imagenes ?? [])].sort((a, b) => a.orden - b.orden),
    [producto],
  )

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

  const imagenActual = imagenes[indiceImagen]
  const urlImagen = imagenActual?.url ?? producto.imagen_principal
  const altImagen =
    imagenActual?.texto_alternativo ||
    `${producto.nombre} en color ${producto.color_nombre}`
  const coloresDisponibles = [
    producto.color_nombre,
    ...(producto.color_secundario &&
    producto.color_secundario !== producto.color_nombre
      ? [producto.color_secundario]
      : []),
  ]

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
              style={{ backgroundColor: colorDe(producto.color_nombre) }}
              aria-hidden="true"
            />
            {producto.color_nombre}
            {producto.color_secundario &&
            producto.color_secundario !== producto.color_nombre ? (
              <>
                {' · '}
                <span
                  className="color-dot"
                  style={{ backgroundColor: colorDe(producto.color_secundario) }}
                  aria-hidden="true"
                />
                {producto.color_secundario}
              </>
            ) : null}
          </p>

          <fieldset className="selector-color">
            <legend>Color</legend>
            <div className="selector-color__opciones">
              {coloresDisponibles.map((nombre) => (
                <label
                  key={nombre}
                  className="selector-color__opcion"
                  title={nombre}
                >
                  <input
                    type="radio"
                    name="color-producto"
                    value={nombre}
                    checked={colorSeleccionado === nombre}
                    onChange={() => setColorSeleccionado(nombre)}
                  />
                  <span
                    className="color-dot"
                    style={{ backgroundColor: colorDe(nombre) }}
                    aria-hidden="true"
                  />
                  <span>{nombre}</span>
                </label>
              ))}
            </div>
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
            color={colorSeleccionado || producto.color_nombre}
            talla={tallaSeleccionada}
          />
        </section>
      </div>
    </main>
  )
}
