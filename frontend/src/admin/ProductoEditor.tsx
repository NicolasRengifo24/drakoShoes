/** Formulario único del dashboard de productos: secciones visibles + progreso. */

import type { FormEvent } from 'react'
import { rutaLocal } from '../api'
import type { EstiloProducto } from '../types'
import type {
  CombinacionAdmin,
  ImagenAdmin,
  ProductoAdmin,
  TipoProductoAdmin,
  VarianteAdmin,
} from './apiAdmin'
import { SeccionCategorias } from './SeccionCategorias'
import { SeccionCombinaciones } from './SeccionCombinaciones'
import { SeccionTallas } from './SeccionTallas'
import type { PasoGuardado, ResultadoPaso } from './useGuardadoProducto'
import type {
  BorradorCombinacion,
  FormularioProducto,
  ImagenPendiente,
  ResultadoAltaTalla,
  ResultadoCombinacion,
} from './useProductoEditor'

interface Props {
  editando: ProductoAdmin | 'nuevo' | null
  form: FormularioProducto
  tallasDisponibles: string[]
  tipos: TipoProductoAdmin[]
  variantes: VarianteAdmin[]
  combinacionesGuardadas: CombinacionAdmin[]
  imagenes: ImagenAdmin[]
  archivos: ImagenPendiente[]
  guardando: boolean
  idGuardado: number | null
  publicado: boolean
  resultados: ResultadoPaso[]
  pendientes: PasoGuardado[]
  onActualizar: (clave: keyof FormularioProducto, valor: string | boolean) => void
  onAlternarTalla: (talla: string, marcada: boolean) => void
  onTodas: () => void
  onAnadirTalla: (talla: string) => ResultadoAltaTalla
  onQuitarTalla: (talla: string) => void
  onAnadirCombinacion: (nombre: string) => ResultadoCombinacion
  onActualizarCombinacion: (
    localId: string,
    cambios: Partial<Pick<BorradorCombinacion, 'nombre' | 'es_principal' | 'orden'>>,
  ) => ResultadoCombinacion
  onMoverCombinacion: (localId: string, direccion: -1 | 1) => void
  onQuitarCombinacion: (localId: string) => ResultadoCombinacion
  onVariantes: (variantes: VarianteAdmin[]) => void
  onImagenes: (imagenes: ImagenAdmin[]) => void
  onArchivos: (archivos: ImagenPendiente[]) => void
  onError: (mensaje: string) => void
  onGuardar: (evento: FormEvent<HTMLFormElement>) => void
  onPublicar: () => void
  onReintentar: (pendientes: PasoGuardado[]) => void
  onCancelar: () => void
}

export function ProductoEditor({
  editando,
  form,
  tallasDisponibles,
  tipos,
  variantes,
  combinacionesGuardadas,
  imagenes,
  archivos,
  guardando,
  idGuardado,
  publicado,
  resultados,
  pendientes,
  onActualizar,
  onAlternarTalla,
  onTodas,
  onAnadirTalla,
  onQuitarTalla,
  onAnadirCombinacion,
  onActualizarCombinacion,
  onMoverCombinacion,
  onQuitarCombinacion,
  onVariantes,
  onImagenes,
  onArchivos,
  onError,
  onGuardar,
  onPublicar,
  onReintentar,
  onCancelar,
}: Props) {
  const productoGuardado = editando !== 'nuevo' ? editando : null
  const productoId = productoGuardado?.id ?? idGuardado
  const urlImagenGuardada = rutaLocal(productoGuardado?.imagen_principal)
  const nombreImagenGuardada = productoGuardado?.nombre ?? form.nombre
  const principales = form.combinaciones.filter(
    (combinacion) => combinacion.es_principal,
  ).length
  const pasos = [
    {
      etiqueta: 'Datos',
      completo: Boolean(
        form.tipo_producto && form.nombre.trim() && form.precio_cop,
      ),
    },
    { etiqueta: 'Categorías', completo: Boolean(form.genero && form.estilo) },
    {
      etiqueta: 'Tallas',
      completo: form.tallasSeleccionadas.length > 0 || variantes.length > 0,
    },
    {
      etiqueta: 'Colores',
      completo:
        form.combinaciones.length > 0 &&
        principales === 1 &&
        form.combinaciones.every((combinacion) => combinacion.nombre.trim()),
    },
    { etiqueta: 'Imágenes', completo: imagenes.length + archivos.length > 0 },
    { etiqueta: 'Publicar', completo: publicado },
  ]
  const primeroPendiente = pasos.find((paso) => !paso.completo)

  return (
    <form
      className="admin-formulario admin-dashboard__form"
      onSubmit={onGuardar}
      noValidate
    >
      <h2 id="admin-productos-editor-titulo">
        {editando === 'nuevo' ? 'Nuevo producto' : 'Editar producto'}
      </h2>
      <p className="admin-nota" id="pe-estado-nota">
        {editando === 'nuevo'
          ? 'El producto se guarda como borrador (inactivo). Publícalo cuando esté listo.'
          : 'El estado activo existente se conserva hasta que decidas publicarlo o desactivarlo.'}
      </p>

      <div className="admin-preview-producto">
        <span className="admin-preview-producto__etiqueta">Imagen actual</span>
        {urlImagenGuardada ? (
          <figure className="admin-preview-producto__figura">
            <img
              src={urlImagenGuardada}
              alt={`Imagen de ${nombreImagenGuardada}`}
              loading="lazy"
            />
            <figcaption className="admin-nota">{nombreImagenGuardada || 'Producto'}</figcaption>
          </figure>
        ) : (
          <p className="admin-preview-producto__vacia">Sin imagen guardada. Sube una en la combinación principal.</p>
        )}
      </div>

      <div className="admin-dashboard">
        <div className="admin-dashboard__bloques">
          <fieldset className="admin-formulario__seccion">
            <legend>Datos</legend>
            <div className="admin-formulario__grid">
              <div className="campo">
                <label htmlFor="pe-tipo">Tipo de producto</label>
                <select
                  id="pe-tipo"
                                    value={form.tipo_producto}
                  onChange={(evento) => onActualizar('tipo_producto', evento.target.value)}
                >
                  <option value="">Selecciona un tipo</option>
                  {tipos.map((tipo) => (
                    <option key={tipo.id} value={tipo.id}>
                      {tipo.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="pe-nombre">Nombre</label>
                <input
                  id="pe-nombre"
                  maxLength={200}
                  value={form.nombre}
                  onChange={(evento) => onActualizar('nombre', evento.target.value)}
                />
              </div>
              <div className="campo">
                <label htmlFor="pe-precio">Precio (COP)</label>
                <input
                  id="pe-precio"
                  type="number"
                  min="1"
                  step="1"
                                    value={form.precio_cop}
                  onChange={(evento) => onActualizar('precio_cop', evento.target.value)}
                />
              </div>
              {editando !== 'nuevo' ? (
                <div className="campo campo--check">
                  <label htmlFor="pe-activo">
                    <input
                      id="pe-activo"
                      type="checkbox"
                      checked={form.activo}
                      onChange={(evento) => onActualizar('activo', evento.target.checked)}
                    />
                    Producto activo (visible en el catálogo)
                  </label>
                </div>
              ) : null}
              <div className="campo campo--completo">
                <label htmlFor="pe-descripcion">Descripción</label>
                <textarea
                  id="pe-descripcion"
                  rows={3}
                  value={form.descripcion}
                  onChange={(evento) => onActualizar('descripcion', evento.target.value)}
                />
              </div>
            </div>
            <p className="admin-nota">
              Escala de talla del producto: {form.escala_talla}. El alta usa CO; las
              tallas US heredadas no se alteran.
            </p>
          </fieldset>

          <SeccionCategorias
            genero={form.genero}
            estilo={form.estilo}
            onGenero={(valor) => onActualizar('genero', valor)}
            onEstilo={(valor: EstiloProducto) => onActualizar('estilo', valor)}
          />

          <SeccionTallas
            seleccionadas={form.tallasSeleccionadas}
            tallasDisponibles={tallasDisponibles}
            tallasPersonalizadas={form.tallasPersonalizadas}
            onAlternar={onAlternarTalla}
            onTodas={onTodas}
            onAnadir={onAnadirTalla}
            onQuitar={onQuitarTalla}
            productoId={productoId}
            variantes={variantes}
            onVariantes={onVariantes}
            onError={onError}
          />

          <SeccionCombinaciones
            combinaciones={form.combinaciones}
            combinacionesGuardadas={combinacionesGuardadas}
            productoId={productoId}
            imagenes={imagenes}
            archivos={archivos}
            onAnadir={onAnadirCombinacion}
            onActualizar={onActualizarCombinacion}
            onMover={onMoverCombinacion}
            onQuitar={onQuitarCombinacion}
            onImagenes={onImagenes}
            onArchivos={onArchivos}
            onError={onError}
          />
        </div>

        <aside className="admin-progreso" aria-label="Progreso del producto">
          <h3>Progreso</h3>
          <ol>
            {pasos.map((paso) => (
              <li
                key={paso.etiqueta}
                aria-current={paso === primeroPendiente ? 'step' : undefined}
              >
                <span>{paso.etiqueta}</span>
                <span className="admin-nota">{paso.completo ? 'Listo' : 'Pendiente'}</span>
              </li>
            ))}
          </ol>
          <p className="admin-nota">
            {primeroPendiente
              ? `Siguiente: ${primeroPendiente.etiqueta}.`
              : 'Todo listo para publicar.'}
          </p>

          <div className="admin-guardado" aria-live="polite">
            {resultados.length === 0 ? (
              <p className="admin-nota" role="status">
                Sin cambios pendientes de guardar.
              </p>
            ) : (
              <ul>
                {resultados.map((resultado, indice) => (
                  <li
                    key={`${resultado.paso}-${resultado.recurso}-${indice}`}
                    className={resultado.ok ? 'admin-guardado__ok' : 'admin-guardado__error'}
                    role={resultado.ok ? 'status' : 'alert'}
                  >
                    <strong>{resultado.recurso}:</strong> {resultado.mensaje}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="admin-formulario__acciones admin-progreso__acciones">
            <button
              className="boton boton--primario"
              type="submit"
              disabled={guardando || (idGuardado !== null && pendientes.length > 0)}
              aria-describedby="pe-publicar-nota"
            >
              {guardando ? 'Guardando…' : editando === 'nuevo' ? 'Guardar' : 'Actualizar'}
            </button>
            <button
              className="boton boton--secundario"
              type="button"
              disabled={
                guardando || idGuardado === null || publicado || pendientes.length > 0
              }
              aria-describedby="pe-publicar-nota"
              onClick={onPublicar}
            >
              Publicar / Activar
            </button>
            {pendientes.length > 0 ? (
              <button
                className="boton boton--secundario"
                type="button"
                disabled={guardando}
                onClick={() => onReintentar(pendientes)}
              >
                Reintentar pasos pendientes
              </button>
            ) : null}
            <button
              className="boton boton--secundario"
              type="button"
              onClick={onCancelar}
            >
              Cancelar
            </button>
          </div>
          <p className="admin-nota" id="pe-publicar-nota">
            {pendientes.length > 0
              ? 'Hay pasos pendientes: usa «Reintentar pasos pendientes» antes de guardar o publicar.'
              : 'Se habilita tras guardar; guardar nunca publica automáticamente.'}
          </p>
        </aside>
      </div>
    </form>
  )
}
