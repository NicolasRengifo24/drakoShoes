import { useEffect, type RefObject } from 'react'

/** 48 estados: el primero es el póster; el resto sale del MP4 cada 5 frames. */
export const HERO_FRAMES = [
  '/hero/poster.webp',
  ...Array.from(
    { length: 47 },
    (_, indice) => `/hero/frame-${String(indice + 1).padStart(3, '0')}.webp`,
  ),
]

const PARALLAX_MOVIL = 16
const PARALLAX_DESKTOP = 40

function limitar(valor: number, tope: number): number {
  return Math.min(tope, Math.max(0, valor))
}

/**
 * Scrub de frames ligado al scroll y parallax acotado. Escucha `scroll` en modo
 * pasivo y aplica cada cambio en un `requestAnimationFrame`. Con movimiento
 * reducido se queda en el póster y el desplazamiento es cero.
 */
export function useHeroFrames(
  contenedorRef: RefObject<HTMLElement | null>,
  imagenRef: RefObject<HTMLImageElement | null>,
): void {
  useEffect(() => {
    const contenedor = contenedorRef.current
    const imagen = imagenRef.current
    if (!contenedor || !imagen) return

    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)')
    const escritorio = window.matchMedia('(min-width: 768px)')
    let raf = 0
    let pendiente = false
    let indiceActual = -1

    const aplicar = (indice: number, parallax: number) => {
      if (indice !== indiceActual) {
        imagen.src = HERO_FRAMES[indice]
        indiceActual = indice
        const siguiente = HERO_FRAMES[indice + 1]
        if (siguiente) {
          const precarga = new Image()
          precarga.src = siguiente
        }
      }
      contenedor.style.setProperty('--hero-parallax', `${parallax}px`)
    }

    const calcular = () => {
      pendiente = false
      if (reducir.matches) {
        aplicar(0, 0)
        return
      }

      const rect = contenedor.getBoundingClientRect()
      const recorrido = Math.max(1, rect.height - window.innerHeight)
      const progreso = limitar(-rect.top / recorrido, 1)
      const indice = Math.round(progreso * (HERO_FRAMES.length - 1))
      const tope = escritorio.matches ? PARALLAX_DESKTOP : PARALLAX_MOVIL
      aplicar(indice, Math.round(progreso * tope))
    }

    const alScroll = () => {
      if (pendiente) return
      pendiente = true
      raf = window.requestAnimationFrame(calcular)
    }

    const reiniciar = () => {
      window.cancelAnimationFrame(raf)
      pendiente = false
      calcular()
    }

    imagen.src = HERO_FRAMES[0]
    indiceActual = 0
    window.addEventListener('scroll', alScroll, { passive: true })
    window.addEventListener('resize', reiniciar)
    reducir.addEventListener('change', reiniciar)
    escritorio.addEventListener('change', reiniciar)
    calcular()

    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('scroll', alScroll)
      window.removeEventListener('resize', reiniciar)
      reducir.removeEventListener('change', reiniciar)
      escritorio.removeEventListener('change', reiniciar)
    }
  }, [contenedorRef, imagenRef])
}
