import { useEffect, useRef, useState } from 'react'

/** Hero con vídeo decorativo en loop y póster estático como respaldo. */
export function Hero() {
  const seccionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [listo, setListo] = useState(false)
  const [fallido, setFallido] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    const seccion = seccionRef.current
    const video = videoRef.current
    if (!seccion || !video) return

    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let montado = true
    let enViewport = false
    let fadeHecho = false
    let falloVideo = false

    const marcarFallo = () => {
      if (!montado || falloVideo) return
      falloVideo = true
      video.autoplay = false
      video.pause()
      setFallido(true)
    }

    const puedeReproducir = () =>
      !media.matches && !falloVideo && !document.hidden && enViewport

    const reproducir = () => {
      if (!puedeReproducir() || !video.paused) return
      const promesa = video.play()
      promesa?.catch(() => {
        if (montado && puedeReproducir()) marcarFallo()
      })
    }

    const sincronizar = () => {
      if (puedeReproducir()) reproducir()
      else video.pause()
    }

    const alReproducir = () => {
      if (fadeHecho || !puedeReproducir()) return
      fadeHecho = true
      setListo(true)
    }

    const alCambiarMovimiento = () => {
      setReduceMotion(media.matches)
      video.autoplay = !media.matches
      if (media.matches) {
        video.pause()
        fadeHecho = false
        setListo(false)
      } else {
        sincronizar()
      }
    }

    const alCambiarVisibilidad = () => sincronizar()

    video.addEventListener('playing', alReproducir)
    video.addEventListener('error', marcarFallo)
    document.addEventListener('visibilitychange', alCambiarVisibilidad)
    media.addEventListener('change', alCambiarMovimiento)

    setReduceMotion(media.matches)
    video.autoplay = !media.matches
    video.pause()

    let observador: IntersectionObserver | undefined
    if ('IntersectionObserver' in window) {
      observador = new IntersectionObserver((entradas) => {
        enViewport = entradas.some((entrada) => entrada.isIntersecting)
        sincronizar()
      })
      observador.observe(seccion)
    } else {
      enViewport = true
      sincronizar()
    }

    return () => {
      montado = false
      observador?.disconnect()
      video.removeEventListener('playing', alReproducir)
      video.removeEventListener('error', marcarFallo)
      document.removeEventListener('visibilitychange', alCambiarVisibilidad)
      media.removeEventListener('change', alCambiarMovimiento)
      video.pause()
    }
  }, [])

  const ocultarVideo = fallido || reduceMotion
  const clasesVideo = [
    'hero__video',
    listo && 'hero__video--activo',
    ocultarVideo && 'hero__video--oculto',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section className="hero" ref={seccionRef} aria-labelledby="hero-titulo">
      <img
        className="hero__poster"
        src="/hero/poster.webp"
        alt=""
        aria-hidden="true"
        width={960}
        height={540}
        fetchPriority="high"
      />
      <video
        ref={videoRef}
        className={clasesVideo}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster="/hero/poster.webp"
        aria-hidden="true"
        disablePictureInPicture
      >
        <source src="/video/video-drako-loop.mp4" type="video/mp4" />
      </video>
      <div className="hero__velo" aria-hidden="true" />
      <div className="hero__contenido">
        <p className="hero__kicker"><span aria-hidden="true" /> Nueva colección urbana</p>
        <h1 id="hero-titulo" className="hero__titulo">
          DRAKO<span>®</span>
        </h1>
        <p className="hero__bajada">Zapatillas urbanas. Actitud callejera. Encuentra el par que lleva tu estilo.</p>
        <a className="boton boton--primario hero__cta" href="#catalogo">
          Ver catálogo
        </a>
      </div>
    </section>
  )
}
