import { useEffect, type RefObject } from 'react'

/**
 * Reveals progresivos con IntersectionObserver. Con movimiento reducido (o sin
 * soporte) todo queda visible desde el inicio: nunca se oculta contenido.
 */
export function useReveal(rootRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const elementos = () =>
      Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)')

    const mostrarTodo = () => {
      elementos().forEach((elemento) => elemento.classList.add('reveal--visible'))
    }

    if (reducir.matches || typeof IntersectionObserver === 'undefined') {
      mostrarTodo()
      return
    }

    const observador = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          if (!entrada.isIntersecting) return
          entrada.target.classList.add('reveal--visible')
          observador.unobserve(entrada.target)
        })
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )

    const observarNuevos = () => {
      elementos().forEach((elemento) => {
        if (!elemento.classList.contains('reveal--visible')) {
          observador.observe(elemento)
        }
      })
    }

    observarNuevos()

    // Los destacados llegan después de la primera llamada a la API.
    const mutaciones = new MutationObserver(observarNuevos)
    mutaciones.observe(root, { childList: true, subtree: true })

    const alCambiarMovimiento = () => {
      if (!reducir.matches) return
      observador.disconnect()
      mutaciones.disconnect()
      mostrarTodo()
    }
    reducir.addEventListener('change', alCambiarMovimiento)

    return () => {
      observador.disconnect()
      mutaciones.disconnect()
      reducir.removeEventListener('change', alCambiarMovimiento)
    }
  }, [rootRef])
}
