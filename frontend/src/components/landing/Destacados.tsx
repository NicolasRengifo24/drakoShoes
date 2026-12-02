import { useDestacados } from '../../hooks/useDestacados'
import type { Navegar } from '../../navegacion'
import { ProductCard } from '../ProductCard'

/** Solo productos reales; sin productos, el bloque no se renderiza. */
export function Destacados({ navegar }: { navegar: Navegar }) {
  const productos = useDestacados()
  if (productos.length === 0) return null

  return (
    <section
      className="destacados reveal"
      data-reveal
      aria-labelledby="destacados-titulo"
    >
      <div className="destacados__cabecera">
        <h2 id="destacados-titulo" className="destacados__titulo">
          Destacados
        </h2>
        <a className="boton boton--secundario" href="#catalogo">
          Probemos con todo
        </a>
      </div>

      <ul className="productos-grid destacados__grid">
        {productos.map((producto) => (
          <ProductCard key={producto.id} producto={producto} navegar={navegar} />
        ))}
      </ul>
    </section>
  )
}
