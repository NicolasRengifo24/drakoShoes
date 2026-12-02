import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiAdmin, mensajeDeError, type TipoProductoAdmin } from './apiAdmin'

interface FormularioTipo {
  nombre: string
  slug: string
}

function formularioVacio(): FormularioTipo {
  return { nombre: '', slug: '' }
}

export function AdminTipos() {
  const [tipos, setTipos] = useState<TipoProductoAdmin[]>([])
  const [cargando, setCargando] = useState(true)
  const [editando, setEditando] = useState<TipoProductoAdmin | 'nuevo' | null>(null)
  const [form, setForm] = useState<FormularioTipo>(formularioVacio)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setTipos(await apiAdmin<TipoProductoAdmin[]>('/api/admin/tipos-producto/'))
    } catch (fallo) {
      setError(mensajeDeError(fallo))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    // Carga asíncrona intencional: los setState de cargar ocurren tras await.
    // oxlint-disable-next-line react/set-state-in-effect
    void cargar()
  }, [cargar])

  function empezar(tipo: TipoProductoAdmin | 'nuevo'): void {
    setError('')
    setEditando(tipo)
    setForm(
      tipo === 'nuevo' ? formularioVacio() : { nombre: tipo.nombre, slug: tipo.slug },
    )
  }

  async function guardar(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault()
    setError('')
    setGuardando(true)
    const payload = { nombre: form.nombre.trim(), slug: form.slug.trim() }
    try {
      if (editando === 'nuevo') {
        await apiAdmin<TipoProductoAdmin>('/api/admin/tipos-producto/', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      } else if (editando) {
        await apiAdmin<TipoProductoAdmin>(`/api/admin/tipos-producto/${editando.id}/`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      }
      setEditando(null)
      await cargar()
    } catch (fallo) {
      setError(mensajeDeError(fallo))
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(tipo: TipoProductoAdmin): Promise<void> {
    if (!window.confirm(`¿Eliminar el tipo "${tipo.nombre}"?`)) return
    setError('')
    try {
      await apiAdmin<void>(`/api/admin/tipos-producto/${tipo.id}/`, {
        method: 'DELETE',
      })
      await cargar()
    } catch (fallo) {
      setError(mensajeDeError(fallo))
    }
  }

  return (
    <section className="admin-seccion" aria-labelledby="admin-tipos-titulo">
      <div className="admin-seccion__cabecera">
        <div>
          <h2 id="admin-tipos-titulo">Tipos de producto</h2>
          <p className="admin-nota">
            No se puede eliminar un tipo que todavía tenga productos asociados.
          </p>
        </div>
        <button
          className="boton boton--primario"
          type="button"
          onClick={() => empezar('nuevo')}
        >
          Nuevo tipo
        </button>
      </div>

      {error ? (
        <p className="admin-error" role="alert">
          {error}
        </p>
      ) : null}
      {cargando ? <p role="status">Cargando tipos…</p> : null}

      <div className="admin-tabla">
        <table>
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Slug</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {tipos.map((tipo) => (
              <tr key={tipo.id}>
                <th scope="row">{tipo.nombre}</th>
                <td>{tipo.slug}</td>
                <td>
                  <div className="admin-acciones">
                    <button type="button" onClick={() => empezar(tipo)}>
                      Editar
                    </button>
                    <button type="button" onClick={() => eliminar(tipo)}>
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!cargando && tipos.length === 0 ? (
              <tr>
                <td colSpan={3}>No hay tipos de producto todavía.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {editando ? (
        <form className="admin-formulario" onSubmit={(evento) => void guardar(evento)}>
          <h3>{editando === 'nuevo' ? 'Nuevo tipo' : 'Editar tipo'}</h3>
          <div className="admin-formulario__grid">
            <div className="campo">
              <label htmlFor="tf-nombre">Nombre</label>
              <input
                id="tf-nombre"
                required
                value={form.nombre}
                onChange={(evento) =>
                  setForm((actual) => ({ ...actual, nombre: evento.target.value }))
                }
              />
            </div>
            <div className="campo">
              <label htmlFor="tf-slug">Slug</label>
              <input
                id="tf-slug"
                required
                value={form.slug}
                onChange={(evento) =>
                  setForm((actual) => ({ ...actual, slug: evento.target.value }))
                }
              />
            </div>
          </div>
          <div className="admin-formulario__acciones">
            <button className="boton boton--primario" type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
            <button
              className="boton boton--secundario"
              type="button"
              onClick={() => setEditando(null)}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}
    </section>
  )
}
