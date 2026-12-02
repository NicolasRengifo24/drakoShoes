import { useState, type FormEvent } from 'react'
import {
  ApiAdminError,
  apiAdmin,
  ensureCsrf,
  type AdminUsuario,
} from './apiAdmin'

interface Props {
  onAutenticado: () => void
}

export function AdminLogin({ onAutenticado }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await ensureCsrf()
      await apiAdmin<AdminUsuario>('/api/admin/login/', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })
      // Django rota el token al iniciar sesión: se refresca antes de otras POST.
      await ensureCsrf()
      onAutenticado()
    } catch (fallo) {
      setError(
        fallo instanceof ApiAdminError
          ? fallo.message
          : 'No se pudo iniciar sesión.',
      )
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="admin-main admin-login" id="contenido">
      <form className="admin-login__formulario" onSubmit={enviar}>
        <div className="admin-login__marca brand">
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
          <span className="brand__nombre">
            DRAKO <span>SHOES</span>
          </span>
        </div>
        <h1>Panel administrativo</h1>
        <p className="admin-login__ayuda">
          Ingresa con un usuario con permisos de administrador.
        </p>

        {error ? (
          <p className="admin-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="campo">
          <label htmlFor="admin-usuario">Usuario</label>
          <input
            id="admin-usuario"
            name="username"
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(evento) => setUsername(evento.target.value)}
          />
        </div>

        <div className="campo">
          <label htmlFor="admin-clave">Contraseña</label>
          <input
            id="admin-clave"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(evento) => setPassword(evento.target.value)}
          />
        </div>

        <button className="boton boton--primario" type="submit" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </main>
  )
}
