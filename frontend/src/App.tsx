import { useCallback, useEffect, useState } from 'react'
import { AdminApp } from './admin/AdminApp'
import { CatalogoPage } from './components/CatalogoPage'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { ProductoDetailPage } from './components/ProductoDetailPage'
import type { Navegar } from './navegacion'

interface Ubicacion {
  pathname: string
  search: string
}

function ubicacionActual(): Ubicacion {
  return {
    pathname: window.location.pathname,
    search: window.location.search,
  }
}

/** `/` → catálogo, `/producto/:slug` → detalle; cualquier otra ruta → catálogo. */
function resolverRuta(pathname: string): { vista: 'catalogo' } | { vista: 'detalle'; slug: string } {
  const coincidencia = pathname.match(/^\/producto\/([^/]+)\/?$/)
  if (coincidencia) {
    try {
      return { vista: 'detalle', slug: decodeURIComponent(coincidencia[1]) }
    } catch {
      return { vista: 'catalogo' }
    }
  }
  return { vista: 'catalogo' }
}

export default function App() {
  const [ubicacion, setUbicacion] = useState<Ubicacion>(ubicacionActual)
  const [tema, setTema] = useState<'dark' | 'light'>(() => {
    const guardado = window.localStorage.getItem('drako-theme')
    return guardado === 'light' ? 'light' : 'dark'
  })

  useEffect(() => {
    document.documentElement.dataset.theme = tema
    document.documentElement.style.colorScheme = tema
    window.localStorage.setItem('drako-theme', tema)
  }, [tema])

  useEffect(() => {
    const alNavegar = () => setUbicacion(ubicacionActual())
    window.addEventListener('popstate', alNavegar)
    return () => window.removeEventListener('popstate', alNavegar)
  }, [])

  const navegar = useCallback<Navegar>((href) => {
    window.history.pushState({}, '', href)
    setUbicacion(ubicacionActual())
    window.scrollTo(0, 0)
  }, [])

  // Los filtros no crean entradas en el historial: solo sincronizan la URL.
  const onFiltrosChange = useCallback((query: string) => {
    window.history.replaceState({}, '', `${window.location.pathname}${query}`)
    setUbicacion(ubicacionActual())
  }, [])

  // El panel admin comparte origen y tiene su propio layout; `/` y
  // `/producto/:slug` siguen resolviéndose exactamente como antes.
  if (/^\/(?:drakoadm|admin-react)(?:\/.*)?$/.test(ubicacion.pathname)) {
    return <AdminApp />
  }

  const ruta = resolverRuta(ubicacion.pathname)

  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <Header
        navegar={navegar}
        tema={tema}
        onCambiarTema={() => setTema((actual) => actual === 'dark' ? 'light' : 'dark')}
      />
      {ruta.vista === 'detalle' ? (
        <ProductoDetailPage key={ruta.slug} slug={ruta.slug} navegar={navegar} />
      ) : (
        <CatalogoPage
          key={ubicacion.search}
          search={ubicacion.search}
          onFiltrosChange={onFiltrosChange}
          navegar={navegar}
        />
      )}
      <Footer navegar={navegar} />
    </>
  )
}
