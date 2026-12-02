import { hexColor } from '../colores'
import { formatearPrecio } from '../formato'
import { manejarClickEnlace, type Navegar } from '../navegacion'
import { ETIQUETA_ESTILO } from '../types'
import type { ProductoList } from '../types'

function colorDe(nombre: string): string {
  return hexColor(nombre) ?? '#3E696D'
}

export function ProductCard({
  producto,
  navegar,
}: {
  producto: ProductoList
  navegar: Navegar
}) {
  const href = `/producto/${encodeURIComponent(producto.slug)}`
  const alt = `${producto.nombre}${
    producto.color_nombre ? ` en color ${producto.color_nombre}` : ''
  }`

  return (
    <li className="producto-card">
      {/* Toda la tarjeta es un único elemento navegable (un solo foco). */}
      <a
        className="producto-card__enlace"
        href={href}
        onClick={(event) => manejarClickEnlace(event, href, navegar)}
      >
        <div className="producto-card__media">
          {producto.imagen_principal ? (
            <img src={producto.imagen_principal} alt={alt} loading="lazy" />
          ) : (
            <span className="producto-card__sin-imagen" aria-hidden="true">
              Sin imagen
            </span>
          )}
        </div>
        <div className="producto-card__info">
          <p className="producto-card__estilo">{ETIQUETA_ESTILO[producto.estilo]}</p>
          <h3 className="producto-card__nombre">{producto.nombre}</h3>
          <p className="producto-card__colores">
            <span className="color-chip">
              <span
                className="color-dot"
                style={{ backgroundColor: colorDe(producto.color_nombre) }}
                aria-hidden="true"
              />
              {producto.color_nombre}
            </span>
            {producto.color_secundario ? (
              <span className="color-chip">
                <span
                  className="color-dot"
                  style={{ backgroundColor: colorDe(producto.color_secundario) }}
                  aria-hidden="true"
                />
                {producto.color_secundario}
              </span>
            ) : null}
          </p>
          <p className="producto-card__precio">
            {formatearPrecio(producto.precio_cop)}
          </p>
        </div>
      </a>
    </li>
  )
}
