/** Panel de imágenes embebido en Productos. */

import { useCallback, useState } from 'react'
import { rutaLocal } from '../api'
import { apiAdmin, mensajeDeError, type ImagenAdmin } from './apiAdmin'
import type { ImagenPendiente } from './useProductoEditor'

interface FormularioImagen {
  texto_alternativo: string
  orden: string
  es_principal: boolean
}

function formularioVacio(): FormularioImagen {
  return { texto_alternativo: '', orden: '0', es_principal: false }
}

/** Libera la principal actual y restaura la anterior si falla el segundo PATCH. */
async function guardarPrincipal(
  imagen: ImagenAdmin,
  imagenes: ImagenAdmin[],
  onRecargar: () => Promise<void>,
  onError: (mensaje: string) => void,
): Promise<void> {
  const anterior = imagenes.find(
    (candidata) =>
      candidata.es_principal &&
      candidata.id !== imagen.id &&
      candidata.combinacion === imagen.combinacion,
  )
  let anteriorDesmarcada = false
  try {
    if (anterior) {
      await apiAdmin<ImagenAdmin>(`/api/admin/imagenes/${anterior.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ es_principal: false }),
      })
      anteriorDesmarcada = true
    }
    await apiAdmin<ImagenAdmin>(`/api/admin/imagenes/${imagen.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ es_principal: true }),
    })
    onError('')
  } catch (fallo) {
    let mensaje = `No se pudo guardar la imagen principal. ${mensajeDeError(fallo)}`
    if (anteriorDesmarcada && anterior) {
      try {
        await apiAdmin<ImagenAdmin>(`/api/admin/imagenes/${anterior.id}/`, {
          method: 'PATCH',
          body: JSON.stringify({ es_principal: true }),
        })
      } catch (falloReversion) {
        mensaje += ` También no se pudo restaurar la imagen principal anterior. ${mensajeDeError(falloReversion)}`
      }
    }
    onError(mensaje)
  }
  await onRecargar()
}

interface PanelProps {
  productoId: number | null
  /** Id real de la combinación; `null` mientras el producto aún no se guardó. */
  combinacionId: number | null
  /** Clave del borrador para reconciliar imágenes pendientes tras guardar. */
  combinacionLocalId: string
  combinacionNombre: string
  imagenes: ImagenAdmin[]
  onImagenes: (imagenes: ImagenAdmin[]) => void
  archivos: ImagenPendiente[]
  onArchivos: (archivos: ImagenPendiente[]) => void
  onError: (mensaje: string) => void
  modo: 'dashboard' | 'rescate'
  idPrefijo: string
}

/** Sin `<form>` propio: se incrusta en el formulario único del dashboard. */
export function PanelImagenes({
  productoId,
  combinacionId,
  combinacionLocalId,
  combinacionNombre,
  imagenes,
  onImagenes,
  archivos,
  onArchivos,
  onError,
  modo,
  idPrefijo,
}: PanelProps) {
  const [form, setForm] = useState<FormularioImagen>(formularioVacio)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [editando, setEditando] = useState<ImagenAdmin | null>(null)
  const [guardando, setGuardando] = useState(false)

  const recargar = useCallback(async () => {
    if (productoId === null) return
    const parametros = new URLSearchParams({ producto: String(productoId) })
    if (combinacionId !== null) {
      parametros.set('combinacion', String(combinacionId))
    }
    onImagenes(
      await apiAdmin<ImagenAdmin[]>(`/api/admin/imagenes/?${parametros.toString()}`),
    )
  }, [combinacionId, onImagenes, productoId])

  function limpiar(): void {
    setForm(formularioVacio())
    setArchivo(null)
    setEditando(null)
  }

  function empezar(imagen: ImagenAdmin | null): void {
    onError('')
    setEditando(imagen)
    setArchivo(null)
    setForm(
      imagen
        ? {
            texto_alternativo: imagen.texto_alternativo,
            orden: String(imagen.orden),
            es_principal: imagen.es_principal,
          }
        : formularioVacio(),
    )
  }

  async function guardar(): Promise<void> {
    onError('')
    if (!editando && !archivo) {
      onError('Selecciona un archivo de imagen.')
      return
    }
    const texto = form.texto_alternativo.trim()
    if (!texto) {
      onError('Escribe el texto alternativo.')
      return
    }

    // En el dashboard se encola antes de existir el producto: se sube al guardar
    // el conjunto, con el id ya creado. El rescate sí necesita productoId.
    if (modo === 'dashboard' && !editando && archivo) {
      onArchivos([
        ...archivos,
        {
          archivo,
          texto_alternativo: texto,
          orden: Number(form.orden) || 0,
          es_principal: form.es_principal,
          combinacionLocalId,
          combinacionNombre,
        },
      ])
      limpiar()
      return
    }

    if (productoId === null) {
      onError('Selecciona un producto antes de gestionar imágenes.')
      return
    }

    const datos = new FormData()
    datos.append('producto', String(productoId))
    if (combinacionId !== null) datos.append('combinacion', String(combinacionId))
    if (archivo) datos.append('archivo', archivo)
    datos.append('texto_alternativo', texto)
    datos.append('orden', form.orden)
    datos.append('es_principal', form.es_principal ? 'true' : 'false')
    setGuardando(true)
    try {
      if (editando) {
        await apiAdmin<ImagenAdmin>(`/api/admin/imagenes/${editando.id}/`, {
          method: 'PATCH',
          body: datos,
        })
      } else {
        await apiAdmin<ImagenAdmin>('/api/admin/imagenes/', {
          method: 'POST',
          body: datos,
        })
      }
      limpiar()
      await recargar()
    } catch (fallo) {
      onError(`No se pudo guardar la imagen. ${mensajeDeError(fallo)}`)
    } finally {
      setGuardando(false)
    }
  }

  async function eliminar(imagen: ImagenAdmin): Promise<void> {
    if (!window.confirm(`¿Eliminar la imagen "${imagen.texto_alternativo}"?`)) return
    onError('')
    try {
      await apiAdmin<void>(`/api/admin/imagenes/${imagen.id}/`, { method: 'DELETE' })
      if (editando?.id === imagen.id) limpiar()
      await recargar()
    } catch (fallo) {
      onError(`No se pudo eliminar la imagen. ${mensajeDeError(fallo)}`)
    }
  }

  return (
    <div className="admin-panel-imagenes">
      <div className="admin-panel-imagenes__editor">
        <div className="campo">
          <label htmlFor={`${idPrefijo}-archivo`}>Archivo de imagen</label>
          <input
            id={`${idPrefijo}-archivo`}
            type="file"
            accept="image/*"
            onChange={(evento) => setArchivo(evento.target.files?.[0] ?? null)}
          />
          {editando ? (
            <span className="admin-nota">Deja vacío para conservar el archivo actual.</span>
          ) : null}
        </div>
        <div className="campo">
          <label htmlFor={`${idPrefijo}-alt`}>Texto alternativo</label>
          <input
            id={`${idPrefijo}-alt`}
            maxLength={200}
            value={form.texto_alternativo}
            onChange={(evento) =>
              setForm((actual) => ({ ...actual, texto_alternativo: evento.target.value }))
            }
          />
        </div>
        <div className="campo">
          <label htmlFor={`${idPrefijo}-orden`}>Orden</label>
          <input
            id={`${idPrefijo}-orden`}
            type="number"
            min="0"
            step="1"
            value={form.orden}
            onChange={(evento) =>
              setForm((actual) => ({ ...actual, orden: evento.target.value }))
            }
          />
        </div>
        <div className="campo campo--check">
          <label htmlFor={`${idPrefijo}-principal`}>
            <input
              id={`${idPrefijo}-principal`}
              type="checkbox"
              checked={form.es_principal}
              onChange={(evento) =>
                setForm((actual) => ({ ...actual, es_principal: evento.target.checked }))
              }
            />
            Imagen principal
          </label>
        </div>
        <div className="admin-formulario__acciones">
          <button
            className="boton boton--secundario"
            type="button"
            disabled={
              guardando ||
              (modo === 'rescate' && (productoId === null || combinacionId === null))
            }
            onClick={() => void guardar()}
          >
            {guardando
              ? 'Guardando…'
              : modo === 'dashboard' && !editando
                ? 'Añadir a la carga'
                : editando
                  ? 'Actualizar imagen'
                  : 'Subir imagen'}
          </button>
          {editando ? (
            <button type="button" className="boton boton--secundario" onClick={limpiar}>
              Cancelar
            </button>
          ) : null}
        </div>
      </div>

      {archivos.length > 0 ? (
        <ul className="admin-lista-resumen" aria-label="Imágenes pendientes de subir">
          {archivos.map((pendiente, indice) => (
            <li key={`${pendiente.archivo.name}-${indice}`}>
              <span>
                <strong>{pendiente.archivo.name}</strong>
                <span className="admin-nota"> · {pendiente.texto_alternativo} · sin subir</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onArchivos(archivos.filter((_, posicion) => posicion !== indice))
                }
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <ul className="admin-imagenes-lista">
        {imagenes.map((imagen) => {
          const url = rutaLocal(imagen.url)
          return (
            <li key={imagen.id} className="admin-imagen-card">
              {url ? (
                <img src={url} alt={imagen.texto_alternativo} loading="lazy" />
              ) : (
                <span>Sin vista previa</span>
              )}
              <div>
                <p>{imagen.texto_alternativo}</p>
                <p className="admin-nota">
                  Orden {imagen.orden} · {imagen.es_principal ? 'Principal' : 'Secundaria'}
                </p>
                <div className="admin-acciones">
                  <button type="button" onClick={() => empezar(imagen)}>
                    Editar
                  </button>
                  {imagen.es_principal ? (
                    <span className="admin-nota">Principal guardada</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void guardarPrincipal(imagen, imagenes, recargar, onError)
                      }
                    >
                      Guardar como principal
                    </button>
                  )}
                  <button type="button" onClick={() => void eliminar(imagen)}>
                    Eliminar
                  </button>
                </div>
              </div>
            </li>
          )
        })}
        {productoId !== null && imagenes.length === 0 ? (
          <li className="admin-nota">Este producto aún no tiene imágenes.</li>
        ) : null}
      </ul>
    </div>
  )
}
