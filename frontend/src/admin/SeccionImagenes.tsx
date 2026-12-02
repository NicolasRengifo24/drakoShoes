/** Imágenes del dashboard: selección local + panel controlado de las guardadas. */

import type { ImagenAdmin } from './apiAdmin'
import { PanelImagenes } from './AdminImagenes'
import type { ImagenPendiente } from './useProductoEditor'

interface Props {
  productoId: number | null
  combinacionId: number | null
  combinacionLocalId: string
  combinacionNombre: string
  imagenes: ImagenAdmin[]
  onImagenes: (imagenes: ImagenAdmin[]) => void
  archivos: ImagenPendiente[]
  onArchivos: (archivos: ImagenPendiente[]) => void
  onError: (mensaje: string) => void
}

export function SeccionImagenes({
  productoId,
  combinacionId,
  combinacionLocalId,
  combinacionNombre,
  imagenes,
  onImagenes,
  archivos,
  onArchivos,
  onError,
}: Props) {
  return (
    <fieldset className="admin-formulario__seccion">
      <legend>Imágenes</legend>
      <p className="admin-nota">
        Añade archivos y su texto alternativo aunque el producto aún no exista: se
        suben al guardar el conjunto. Si alguna falla, se conservan para reintentar
        sin volver a elegirlos.
      </p>
      <div className="admin-seccion__cabecera">
        <h3 className="admin-subtitulo">Imágenes guardadas</h3>
      </div>
      <PanelImagenes
        productoId={productoId}
        combinacionId={combinacionId}
        combinacionLocalId={combinacionLocalId}
        combinacionNombre={combinacionNombre}
        imagenes={imagenes}
        onImagenes={onImagenes}
        archivos={archivos}
        onArchivos={onArchivos}
        onError={onError}
        modo="dashboard"
        idPrefijo="pe-imagen"
      />
    </fieldset>
  )
}
