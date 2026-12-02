import type { MouseEvent } from 'react'
import { irAAncla, manejarClickEnlace, type Navegar } from '../navegacion'
import { hrefWhatsappGeneral } from '../whatsapp'
import { RedesSociales } from './RedesSociales'

const CATEGORIAS = [
  { etiqueta: 'Hombre', href: '/?genero=HOMBRE' },
  { etiqueta: 'Mujer', href: '/?genero=MUJER' },
  { etiqueta: 'Unisex', href: '/?genero=UNISEX' },
  { etiqueta: 'Casual', href: '/?estilo=CASUAL' },
  { etiqueta: 'Deportivo', href: '/?estilo=DEPORTIVO' },
]

export function Footer({ navegar }: { navegar: Navegar }) {
  const alHacerClic =
    (href: string, ancla?: string) =>
    (event: MouseEvent<HTMLAnchorElement>): void => {
      if (ancla) {
        irAAncla(event, ancla, navegar)
        return
      }
      manejarClickEnlace(event, href, navegar)
    }

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__bloque site-footer__marca">
          <a className="brand" href="/" onClick={alHacerClic('/')}>
            <span className="brand__logo">
              <img
                src="/logo-drako.jpeg"
                alt=""
                width={44}
                height={44}
                loading="lazy"
                decoding="async"
              />
            </span>
            <span className="brand__nombre">
              DRAKO <span>SHOES</span>
            </span>
            <span className="sr-only"> — ir al catálogo</span>
          </a>
          <p className="site-footer__bajada">
            Zapatillas urbanas para consultar y encontrar tu próximo par.
          </p>
          <a
            className="boton boton--primario site-footer__cta"
            href={hrefWhatsappGeneral}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Consultar por WhatsApp (se abre en una pestaña nueva)"
          >
            Consultar por WhatsApp
          </a>
          <RedesSociales />
        </div>

        <nav className="site-footer__bloque" aria-label="Navegación del pie">
          <h2 className="site-footer__titulo">Navegación</h2>
          <a href="/" onClick={alHacerClic('/')}>
            Inicio
          </a>
          <a href="#catalogo" onClick={alHacerClic('#catalogo', 'catalogo')}>
            Colección
          </a>
          <a href="#categorias" onClick={alHacerClic('#categorias', 'categorias')}>
            Categorías
          </a>
        </nav>

        <nav className="site-footer__bloque" aria-label="Categorías del pie">
          <h2 className="site-footer__titulo">Categorías</h2>
          {CATEGORIAS.map((categoria) => (
            <a key={categoria.href} href={categoria.href} onClick={alHacerClic(categoria.href)}>
              {categoria.etiqueta}
            </a>
          ))}
        </nav>

      </div>

      <div className="site-footer__bottom">
        <p>© 2026 Drako Shoes</p>
        <a href="#contenido">Volver arriba</a>
      </div>
    </footer>
  )
}
