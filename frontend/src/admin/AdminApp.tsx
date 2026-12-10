import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { AdminLogin } from './AdminLogin'
import { AdminProductos } from './AdminProductos'
import { AdminTipos } from './AdminTipos'
import {
  ApiAdminError,
  apiAdmin,
  ensureCsrf,
  registrarNoAutorizado,
  type AdminUsuario,
} from './apiAdmin'
import { estadoGuardadoInicial, type EstadoGuardado } from './useGuardadoProducto'
import type { BorradorProducto, ImagenPendiente } from './useProductoEditor'

type VistaAdmin = 'productos' | 'variantes' | 'imagenes' | 'tipos'

/** Navegación principal: solo Productos y Tipos de producto. */
const VISTAS: { clave: VistaAdmin; etiqueta: string }[] = [
  { clave: 'productos', etiqueta: 'Productos' },
  { clave: 'tipos', etiqueta: 'Tipos de producto' },
]

function vistaDesdeRuta(pathname: string): VistaAdmin {
  const segmento = pathname.replace(/^\/(?:drakoadm|admin-react)\/?/, '').split('/')[0]
  const encontrada = VISTAS.find((vista) => vista.clave === segmento)
  if (encontrada) return encontrada.clave
  // Las rutas legacy se redirigen a Productos con replaceState.
  if (segmento === 'variantes' || segmento === 'imagenes' || segmento === 'marcas') {
    return 'productos'
  }
  return 'productos'
}

export function AdminApp() {
  const [cargando, setCargando] = useState(true)
  const [usuario, setUsuario] = useState<AdminUsuario | null>(null)
  const [errorCarga, setErrorCarga] = useState('')
  const [errorSalida, setErrorSalida] = useState('')
  const [vista, setVista] = useState<VistaAdmin>(() =>
    vistaDesdeRuta(window.location.pathname),
  )
  /** Borrador en memoria: nunca en sessionStorage. */
  const [borrador, setBorrador] = useState<BorradorProducto | null>(null)
  /** Guardado e imágenes pendientes viven aquí para sobrevivir a redirecciones. */
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoGuardado>(estadoGuardadoInicial)
  const [archivosPendientes, setArchivosPendientes] = useState<ImagenPendiente[]>([])

  const cargarMe = useCallback(async () => {
    try {
      const datos = await apiAdmin<AdminUsuario>('/api/admin/me/')
      setUsuario(datos)
    } catch (fallo) {
      if (fallo instanceof ApiAdminError && (fallo.status === 401 || fallo.status === 403)) {
        setUsuario(null)
      } else {
        setErrorCarga(
          fallo instanceof ApiAdminError
            ? fallo.message
            : 'No se pudo verificar la sesión.',
        )
      }
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    registrarNoAutorizado(() => setUsuario(null))
    const alNavegar = () => setVista(vistaDesdeRuta(window.location.pathname))
    window.addEventListener('popstate', alNavegar)
    // Redirige rutas legacy a /drakoadm/productos con replaceState.
    const segmento = window.location.pathname.replace(/^\/(?:drakoadm|admin-react)\/?/, '').split('/')[0]
    if (segmento === 'variantes' || segmento === 'imagenes' || segmento === 'marcas' || /^\/admin-react(?:\/|$)/.test(window.location.pathname)) {
      window.history.replaceState({}, '', '/drakoadm/productos')
    }
    // Carga asíncrona intencional: los setState de cargarMe ocurren tras await.
    // oxlint-disable-next-line react/set-state-in-effect
    void cargarMe()
    return () => {
      registrarNoAutorizado(null)
      window.removeEventListener('popstate', alNavegar)
    }
  }, [cargarMe])

  function recargar(): void {
    setCargando(true)
    setErrorCarga('')
    void cargarMe()
  }

  function navegar(destino: VistaAdmin, reemplazar = false): void {
    const ruta = `/drakoadm/${destino}`
    if (reemplazar) window.history.replaceState({}, '', ruta)
    else window.history.pushState({}, '', ruta)
    setVista(destino)
  }

  async function salir(): Promise<void> {
    setErrorSalida('')
    try {
      await apiAdmin<void>('/api/admin/logout/', { method: 'POST' })
    } catch (fallo) {
      setErrorSalida(
        fallo instanceof ApiAdminError ? fallo.message : 'No se pudo cerrar la sesión.',
      )
    } finally {
      setUsuario(null)
      void ensureCsrf().catch(() => {})
    }
  }

  let contenido: ReactNode
  if (cargando) {
    contenido = (
      <main className="admin-main" id="contenido">
        <p role="status">Cargando panel…</p>
      </main>
    )
  } else if (errorCarga) {
    contenido = (
      <main className="admin-main" id="contenido">
        <p className="admin-error" role="alert">
          {errorCarga}
        </p>
        <button className="boton boton--primario" type="button" onClick={recargar}>
          Reintentar
        </button>
      </main>
    )
  } else if (!usuario) {
    contenido = <AdminLogin onAutenticado={recargar} />
  } else {
    contenido = (
      <main className="admin-main" id="contenido">
        <header className="admin-header">
          <div className="admin-header__marca brand">
            <span className="brand__logo">
              <img
                src="/logo-drako.jpeg"
                alt=""
                width="88"
                height="88"
                loading="eager"
                decoding="async"
              />
            </span>
            <div className="admin-header__texto">
              <span className="brand__nombre">
                DRAKO <span>SHOES</span>
              </span>
              <p>Administración · Sesión: {usuario.username}</p>
            </div>
          </div>
          <nav className="admin-nav" aria-label="Navegación del panel">
            {VISTAS.map((opcion) => (
              <button
                key={opcion.clave}
                type="button"
                className="admin-nav__enlace"
                aria-current={vista === opcion.clave ? 'page' : undefined}
                onClick={() => navegar(opcion.clave)}
              >
                {opcion.etiqueta}
              </button>
            ))}
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => void salir()}
            >
              Cerrar sesión
            </button>
          </nav>
        </header>

        {errorSalida ? (
          <p className="admin-error" role="alert">
            {errorSalida}
          </p>
        ) : null}

        {vista === 'productos' ? (
          <AdminProductos
            borrador={borrador}
            onBorrador={setBorrador}
            estadoGuardado={estadoGuardado}
            onEstadoGuardado={setEstadoGuardado}
            archivos={archivosPendientes}
            onArchivos={setArchivosPendientes}
            onIrATipos={() => navegar('tipos')}
          />
        ) : null}
        {vista === 'tipos' ? <AdminTipos /> : null}
      </main>
    )
  }

  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      {contenido}
    </>
  )
}
