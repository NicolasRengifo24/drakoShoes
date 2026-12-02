import type { MouseEvent } from 'react'

export type Navegar = (href: string) => void

/** Enlaces reales (<a>): solo se intercepta el clic principal sin modificadores. */
export function manejarClickEnlace(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  navegar: Navegar,
): void {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }
  event.preventDefault()
  navegar(href)
}

/**
 * Anclas del landing: en home se deja al navegador aplicar los offsets CSS;
 * en detalle se vuelve a home y se baja al id tras el render (sin tocar popstate).
 */
export function irAAncla(
  event: MouseEvent<HTMLAnchorElement>,
  id: string,
  navegar: Navegar,
): void {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    !window.location.pathname.startsWith('/producto/')
  ) {
    return
  }

  event.preventDefault()
  navegar('/')
  window.requestAnimationFrame(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById(id)?.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'start',
    })
  })
}
