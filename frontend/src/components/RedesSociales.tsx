const REDES = [
  {
    etiqueta: 'Instagram',
    href: 'https://www.instagram.com/drakoshoescol/',
    icono: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4.5" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    etiqueta: 'Facebook',
    href: 'https://www.facebook.com/DrakoShoes/',
    icono: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M14.5 8.5h2.6V5h-2.6a4.5 4.5 0 0 0-4.5 4.5v2.5H7.5v3h2.5V21h3.5v-5.5h2.6l.4-3h-3V9.5a1 1 0 0 1 1-1z" />
      </svg>
    ),
  },
  {
    etiqueta: 'TikTok',
    href: 'https://www.tiktok.com/@drakoshoes',
    icono: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M14 3.2c.45 2.25 1.95 3.75 4.3 4.05v3.2c-1.65 0-3.2-.5-4.5-1.35v5.9a5.1 5.1 0 1 1-5.1-5.1c.3 0 .65.03.95.08v3.3a1.9 1.9 0 1 0 1.25 1.8V3.2H14z" />
      </svg>
    ),
  },
]

export function RedesSociales() {
  return (
    <section className="redes-sociales" aria-label="Redes sociales">
      <h2 className="site-footer__titulo">Síguenos</h2>
      <ul className="redes-sociales__lista">
        {REDES.map((red) => (
          <li key={red.etiqueta}>
            <a
              className="redes-sociales__enlace"
              href={red.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {red.icono}
              <span className="sr-only redes-sociales__texto">{red.etiqueta}</span>
              <span className="sr-only">{' (se abre en una pestaña nueva)'}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
