import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { irAAncla, manejarClickEnlace, type Navegar } from '../navegacion'
import { hrefWhatsappGeneral } from '../whatsapp'

type Enlace = {
  etiqueta: string
  href: string
  ancla?: string
}

const ENLACES: Enlace[] = [
  { etiqueta: 'Inicio', href: '/' },
  { etiqueta: 'Colección', href: '#catalogo', ancla: 'catalogo' },
  { etiqueta: 'Categorías', href: '#categorias', ancla: 'categorias' },
]

export function Header({
  navegar,
  tema,
  onCambiarTema,
}: {
  navegar: Navegar
  tema: 'dark' | 'light'
  onCambiarTema: () => void
}) {
  const [menuAbierto, setMenuAbierto] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!menuAbierto) return

    menuRef.current?.querySelector<HTMLAnchorElement>('a')?.focus()
    const alPulsarEsc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuAbierto(false)
      toggleRef.current?.focus()
    }
    window.addEventListener('keydown', alPulsarEsc)
    return () => window.removeEventListener('keydown', alPulsarEsc)
  }, [menuAbierto])

  const alHacerClic =
    (enlace: Enlace) =>
    (event: MouseEvent<HTMLAnchorElement>): void => {
      setMenuAbierto(false)
      if (enlace.ancla) {
        irAAncla(event, enlace.ancla, navegar)
        return
      }
      manejarClickEnlace(event, enlace.href, navegar)
    }

  const alClicBrand = (event: MouseEvent<HTMLAnchorElement>): void => {
    setMenuAbierto(false)
    manejarClickEnlace(event, '/', navegar)
  }

  const renderEnlaces = (clase: string) =>
    ENLACES.map((enlace) => (
      <a
        key={enlace.etiqueta}
        className={clase}
        href={enlace.href}
        onClick={alHacerClic(enlace)}
      >
        {enlace.etiqueta}
      </a>
    ))

  const renderCta = (clase: string) => (
    <a
      className={`boton boton--primario ${clase}`}
      href={hrefWhatsappGeneral}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contacto WhatsApp — se abre en una pestaña nueva"
      onClick={() => setMenuAbierto(false)}
    >
      Contacto WhatsApp
    </a>
  )

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="brand" href="/" onClick={alClicBrand}>
          <span className="brand__logo">
            <img
              src="/logo-drako.jpeg"
              alt=""
              width={40}
              height={40}
              loading="eager"
              decoding="async"
            />
          </span>
          <span className="brand__nombre">
            DRAKO <span>SHOES</span>
          </span>
          <span className="sr-only"> — ir al catálogo</span>
        </a>
        <p className="site-header__tagline">Zapatillas Drako</p>

        <nav className="site-nav" aria-label="Navegación principal">
          {renderEnlaces('site-nav__enlace')}
          <button
            type="button"
            className="theme-toggle"
            aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-pressed={tema === 'light'}
            onClick={onCambiarTema}
          >
            <span aria-hidden="true">{tema === 'dark' ? '☀' : '◐'}</span>
            <span className="theme-toggle__texto">{tema === 'dark' ? 'Claro' : 'Oscuro'}</span>
          </button>
          {renderCta('site-nav__cta')}
        </nav>

        <button
          ref={toggleRef}
          type="button"
          className="site-header__toggle"
          aria-expanded={menuAbierto}
          aria-controls="menu-movil"
          aria-label={menuAbierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
          onClick={() => setMenuAbierto((abierto) => !abierto)}
        >
          <span aria-hidden="true">{menuAbierto ? '×' : '☰'}</span>
        </button>
      </div>

      <nav
        id="menu-movil"
        ref={menuRef}
        className="menu-movil"
        aria-label="Navegación móvil"
        hidden={!menuAbierto}
      >
        {renderEnlaces('menu-movil__enlace')}
        <button
          type="button"
          className="theme-toggle theme-toggle--movil"
          aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-pressed={tema === 'light'}
          onClick={onCambiarTema}
        >
          <span aria-hidden="true">{tema === 'dark' ? '☀' : '◐'}</span>
          <span>Modo {tema === 'dark' ? 'claro' : 'oscuro'}</span>
        </button>
        {renderCta('menu-movil__cta')}
      </nav>
    </header>
  )
}
