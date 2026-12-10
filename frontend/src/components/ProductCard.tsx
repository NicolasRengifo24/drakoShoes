import { hexColor } from '../colores'
import { formatearPrecio } from '../formato'
import { manejarClickEnlace, type Navegar } from '../navegacion'
import { ETIQUETA_ESTILO } from '../types'
import type { ProductoList } from '../types'

function colorDe(nombre: string): string {
  return hexColor(nombre) ?? '#8a8a8a'
}

export function ProductCard({
  producto,
  navegar,
}: {
  producto: ProductoList
  navegar: Navegar
}) {
  const href = `/producto/${encodeURIComponent(producto.slug)}`
  const combinaciones = producto.combinaciones ?? []
  const visibles = combinaciones.length > 0 ? combinaciones : [{ id: 0, nombre: producto.color_nombre, es_principal: true }]
  const extra = visibles.length - 2
  const alt = `${producto.nombre}${
    producto.color_nombre ? ` en ${producto.color_nombre}` : ''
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
            {visibles.slice(0, 2).map((combinacion) => (
              <span className="color-chip" key={combinacion.id}>
                <span
                  className="color-dot"
                  style={{ backgroundColor: colorDe(combinacion.nombre) }}
                  aria-hidden="true"
                />
                {combinacion.nombre}
              </span>
            ))}
            {extra > 0 ? <span className="admin-nota">+{extra}</span> : null}
          </p>
          <p className="producto-card__precio">
            {formatearPrecio(producto.precio_cop)}
          </p>
        </div>
      </a>
    </li>
  )
}
