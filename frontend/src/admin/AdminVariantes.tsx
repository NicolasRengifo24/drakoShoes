/** Panel de tallas embebido en Productos. */

import { useCallback, useState } from 'react'
import { OTRA_TALLA, TALLAS_CO, TALLAS_US, esTallaCatalogo } from '../tallas'
import { apiAdmin, mensajeDeError, type VarianteAdmin } from './apiAdmin'

interface FormularioVariante {
  talla: string
  tallaLibre: string
  activo: boolean
}

function formularioVacio(): FormularioVariante {
  return { talla: '', tallaLibre: '', activo: true }
}

interface PanelProps {
  productoId: number | null
  variantes: VarianteAdmin[]
  onVariantes: (variantes: VarianteAdmin[]) => void
  onError: (mensaje: string) => void
  /** En el alta solo se permite «Otra»; CO va en el multi-check y US queda intacto. */
  permitirCatalogo: boolean
  idPrefijo: string
}

/** Sin `<form>` propio: se incrusta en el formulario único del dashboard. */
export function PanelVariantes({
  productoId,
  variantes,
  onVariantes,
  onError,
  permitirCatalogo,
  idPrefijo,
}: PanelProps) {
  const [form, setForm] = useState<FormularioVariante>(formularioVacio)
  const [editando, setEditando] = useState<VarianteAdmin | null>(null)
  const [guardando, setGuardando] = useState(false)

  const recargar = useCallback(async () => {
    if (productoId === null) return
    onVariantes(
      await apiAdmin<VarianteAdmin[]>(`/api/admin/variantes/?producto=${productoId}`),
    )
  }, [onVariantes, productoId])

  function empezar(variante: VarianteAdmin | null): void {
    onError('')
    setEditando(variante)
    setForm(
      variante === null
        ? formularioVacio()
        : {
            talla: esTallaCatalogo(variante.talla) && permitirCatalogo ? variante.talla : OTRA_TALLA,
            tallaLibre:
              esTallaCatalogo(variante.talla) && permitirCatalogo ? '' : variante.talla,
            activo: variante.activo,
          },
    )
  }

  async function guardar(): Promise<void> {
    onError('')
    if (productoId === null) {
      onError('Guarda el producto antes de añadir tallas.')
      return
    }
    const talla = (form.talla === OTRA_TALLA ? form.tallaLibre : form.talla).trim()
    if (!talla) {
      onError('Escribe la talla antes de guardar.')
      return
    }
    if (talla.length > 20) {
      onError('La talla no puede superar los 20 caracteres.')
      return
    }
    setGuardando(true)
    const cuerpo = { producto: productoId, talla, activo: form.activo }
    try {
      if (editando) {
        await apiAdmin<VarianteAdmin>(`/api/admin/variantes/${editando.id}/`, {
          method: 'PATCH',
          body: JSON.stringify(cuerpo),
        })
      } else {
        await apiAdmin<VarianteAdmin>('/api/admin/variantes/', {
          method: 'POST',
          body: JSON.stringify(cuerpo),
        })
      }
      setEditando(null)
      setForm(formularioVacio())
      await recargar()
    } catch (fallo) {
      onError(`No se pudo guardar la talla. ${mensajeDeError(fallo)}`)
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(variante: VarianteAdmin): Promise<void> {
    if (!window.confirm(`¿Eliminar la talla ${variante.talla}?`)) return
    onError('')
    try {
      await apiAdmin<void>(`/api/admin/variantes/${variante.id}/`, { method: 'DELETE' })
      if (editando?.id === variante.id) empezar(null)
      await recargar()
    } catch (fallo) {
      onError(`No se pudo eliminar la talla. ${mensajeDeError(fallo)}`)
    }
  }

  return (
    <div className="admin-panel-variantes">
      <div className="admin-panel-variantes__editor">
        <div className="campo">
          <label htmlFor={`${idPrefijo}-talla`}>Talla</label>
          <select
            id={`${idPrefijo}-talla`}
            value={form.talla}
            onChange={(evento) =>
              setForm((actual) => ({ ...actual, talla: evento.target.value }))
            }
          >
            <option value="">Selecciona una opción</option>
            {permitirCatalogo ? (
              <>
                <optgroup label="Colombia (CO)">
                  {TALLAS_CO.map((talla) => (
                    <option key={`CO-${talla}`} value={talla}>
                      CO {talla}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Estados Unidos (US)">
                  {TALLAS_US.map((talla) => (
                    <option key={`US-${talla}`} value={talla}>
                      US {talla}
                    </option>
                  ))}
                </optgroup>
              </>
            ) : null}
            <option value={OTRA_TALLA}>Otra talla…</option>
          </select>
        </div>
        {form.talla === OTRA_TALLA ? (
          <div className="campo">
            <label htmlFor={`${idPrefijo}-libre`}>Escribe la talla</label>
            <input
              id={`${idPrefijo}-libre`}
              maxLength={20}
              value={form.tallaLibre}
              placeholder="Ej. 39.5"
              onChange={(evento) =>
                setForm((actual) => ({ ...actual, tallaLibre: evento.target.value }))
              }
            />
            <span className="admin-nota">Se guarda literalmente; hasta 20 caracteres.</span>
          </div>
        ) : null}
        <div className="campo campo--check">
          <label htmlFor={`${idPrefijo}-activo`}>
            <input
              id={`${idPrefijo}-activo`}
              type="checkbox"
              checked={form.activo}
              onChange={(evento) =>
                setForm((actual) => ({ ...actual, activo: evento.target.checked }))
              }
            />
            Mostrar/Ocultar talla
          </label>
        </div>
        <div className="admin-formulario__acciones">
          <button
            className="boton boton--secundario"
            type="button"
            disabled={guardando || productoId === null}
            onClick={() => void guardar()}
          >
            {guardando ? 'Guardando…' : editando ? 'Actualizar talla' : 'Añadir talla'}
          </button>
          {editando ? (
            <button type="button" className="boton boton--secundario" onClick={() => empezar(null)}>
              Cancelar
            </button>
          ) : null}
        </div>
      </div>

      <ul className="admin-lista-resumen">
        {variantes.map((variante) => (
          <li key={variante.id}>
            <span>
              <strong>{variante.talla}</strong>
              <span className="admin-nota">
                {variante.activo ? ' visible' : ' oculta'}
                {permitirCatalogo && !esTallaCatalogo(variante.talla) ? ' · otra talla' : ''}
              </span>
            </span>
            <span className="admin-acciones">
              <button type="button" onClick={() => empezar(variante)}>
                Editar
              </button>
              <button type="button" onClick={() => void eliminar(variante)}>
                Eliminar
              </button>
            </span>
          </li>
        ))}
        {productoId !== null && variantes.length === 0 ? (
          <li className="admin-nota">Este producto aún no tiene tallas guardadas.</li>
        ) : null}
      </ul>
    </div>
  )
}
