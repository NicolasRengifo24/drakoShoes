/** Orquestador del dashboard integrado de productos. */

import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { rutaLocal } from '../api'
import { formatearPrecio } from '../formato'
import { ETIQUETA_ESTILO } from '../types'
import { apiAdmin, mensajeDeError, type ProductoAdmin } from './apiAdmin'
import { ProductoEditor } from './ProductoEditor'
import {
  useGuardadoProducto,
  type ArgumentosGuardado,
  type EstadoGuardado,
  type PasoGuardado,
} from './useGuardadoProducto'
import {
  useProductoEditor,
  type BorradorProducto,
  type ImagenPendiente,
} from './useProductoEditor'

interface Props {
  borrador: BorradorProducto | null
  onBorrador: (borrador: BorradorProducto | null) => void
  /** Estado de guardado elevado: sobrevive a redirecciones internas. */
  estadoGuardado: EstadoGuardado
  onEstadoGuardado: (estado: EstadoGuardado) => void
  archivos: ImagenPendiente[]
  onArchivos: (archivos: ImagenPendiente[]) => void
  onIrATipos: () => void
}

export function AdminProductos({
  borrador,
  onBorrador,
  estadoGuardado,
  onEstadoGuardado,
  archivos,
  onArchivos,
  onIrATipos,
}: Props) {
  const {
    productos,
    tipos,
    cargando,
    cargandoEditor,
    error,
    setError,
    form,
    tallasDisponibles,
    editando,
    variantes,
    combinaciones,
    imagenes,
    setVariantes,
    setImagenes,
    cargar,
    recargarEditor,
    empezarNuevo,
    empezarEdicion,
    actualizar,
    alternarTalla,
    marcarTodas,
    anadirTallaPersonalizada,
    quitarTallaPersonalizada,
    anadirCombinacion,
    actualizarCombinacion,
    moverCombinacion,
    quitarCombinacion,
    cerrar,
    eliminar,
  } = useProductoEditor({ borrador, onBorrador })

  const [busqueda, setBusqueda] = useState('')

  const onRecargar = useCallback(
    async (idProducto: number) => {
      await cargar()
      await recargarEditor(idProducto)
    },
    [cargar, recargarEditor],
  )
  const {
    estado,
    guardar,
    reintentar,
    publicar,
    limpiar,
    pendientes,
  } = useGuardadoProducto({
    estado: estadoGuardado,
    onEstado: onEstadoGuardado,
    onRecargar,
  })

  const filtrados = useMemo(() => {
    const consulta = busqueda.trim().toLowerCase()
    if (!consulta) return productos
    return productos.filter((producto) =>
      [
        producto.nombre,
        producto.slug,
        ...(producto.combinaciones ?? []).map((combinacion) => combinacion.nombre),
      ].some((valor) => (valor ?? '').toLowerCase().includes(consulta)),
    )
  }, [productos, busqueda])

  function empezarNuevoDashboard(): void {
    onArchivos([])
    limpiar()
    empezarNuevo()
  }

  async function empezarEdicionDashboard(producto: ProductoAdmin): Promise<void> {
    onArchivos([])
    limpiar()
    await empezarEdicion(producto)
  }

  /** Validación manual: el form usa `noValidate` para mostrar errores con role="alert". */
  function validarFormulario(): string | null {
    if (!form.tipo_producto) return 'Crea primero un tipo de producto desde la pestaña Tipos.'
    if (!form.nombre.trim()) return 'Escribe el nombre del producto.'
    if (!form.precio_cop || Number(form.precio_cop) < 1) {
      return 'El precio (COP) debe ser mayor que 0.'
    }
    if (form.combinaciones.length === 0) {
      return 'Añade al menos una combinación de color.'
    }
    if (
      form.combinaciones.some(
        (combinacion) => !combinacion.nombre.trim(),
      )
    ) {
      return 'Escribe el nombre de cada combinación de color.'
    }
    if (
      form.combinaciones.filter((combinacion) => combinacion.es_principal).length !== 1
    ) {
      return 'Marca exactamente una combinación principal.'
    }
    return null
  }

  /** Se recalcula en cada acción: el rescate puede haber cambiado tallas/imágenes. */
  function argsActuales(): ArgumentosGuardado {
    return {
      editando,
      payload: {
        tipo_producto: Number(form.tipo_producto),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion,
        genero: form.genero,
        estilo: form.estilo,
        escala_talla: form.escala_talla,
        precio_cop: form.precio_cop,
        activo: form.activo,
      },
      tallas: form.tallasSeleccionadas,
      tallasDisponibles,
      combinaciones: form.combinaciones,
      imagenes: archivos,
    }
  }

  async function guardarDashboard(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault()
    setError('')
    const errorFormulario = validarFormulario()
    if (errorFormulario) {
      setError(errorFormulario)
      return
    }
    if (estado.idGuardado !== null && pendientes.length > 0) {
      setError(
        'Este producto ya tiene un guardado parcial. Usa «Reintentar pasos pendientes» para no duplicarlo.',
      )
      return
    }
    const completo = await guardar(argsActuales())
    if (completo) {
      onArchivos([])
      cerrar()
    }
  }

  async function reintentarDashboard(pendientesActuales: PasoGuardado[]): Promise<void> {
    setError('')
    const completo = await reintentar(pendientesActuales, argsActuales())
    if (completo) {
      onArchivos([])
      cerrar()
    }
  }

  async function publicarDashboard(): Promise<void> {
    setError('')
    if (estado.idGuardado === null) return
    if (pendientes.length > 0) {
      setError(
        'Hay pasos pendientes. Usa «Reintentar pasos pendientes» antes de publicar.',
      )
      return
    }
    // `publicar` devuelve false si queda cualquier resultado fallido: no cerramos.
    const completo = await publicar(estado.idGuardado)
    if (completo) {
      onArchivos([])
      cerrar()
    }
  }

  async function alternar(producto: ProductoAdmin): Promise<void> {
    setError('')
    try {
      await apiAdmin<ProductoAdmin>(`/api/admin/productos/${producto.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !producto.activo }),
      })
      await cargar()
    } catch (fallo) {
      setError(mensajeDeError(fallo))
    }
  }

  return (
    <section className="admin-seccion" aria-labelledby="admin-productos-titulo">
      <div className="admin-seccion__cabecera">
        <div>
          <h2 id="admin-productos-titulo">Productos</h2>
          <p className="admin-nota">
            Alta y edición en una sola vista: datos, categorías, tallas e imágenes.
            Guardar no publica el producto.
          </p>
        </div>
        {!cargando && tipos.length > 0 ? (
          <button
            className="boton boton--primario"
            type="button"
            onClick={empezarNuevoDashboard}
          >
            Nuevo producto
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="admin-error" role="alert">
          {error}
        </p>
      ) : null}
      {cargando ? <p role="status">Cargando productos…</p> : null}

      {!cargando && tipos.length === 0 ? (
        <div className="admin-vacio" role="status">
          <p>
            Todavía no hay tipos de producto. Crea uno para poder dar de alta
            productos.
          </p>
          <button className="boton boton--primario" type="button" onClick={onIrATipos}>
            Ir a Tipos
          </button>
        </div>
      ) : null}

        <div className="admin-barra">
          <label htmlFor="admin-buscar">Buscar en el panel</label>
          <input
            id="admin-buscar"
            type="search"
            value={busqueda}
            placeholder="Nombre o combinación de color"
            onChange={(evento) => setBusqueda(evento.target.value)}
          />
          <span>{filtrados.length} resultado(s)</span>
        </div>

      <div className="admin-tabla">
        <table>
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Imagen</th>
              <th scope="col">Precio</th>
              <th scope="col">Género</th>
              <th scope="col">Estilo</th>
              <th scope="col">Activo</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((producto) => {
              const urlImagen = rutaLocal(producto.imagen_principal)
              return (
                <tr key={producto.id}>
                  <th scope="row">{producto.nombre}</th>
                  <td>
                    {urlImagen ? (
                      <img
                        className="admin-miniatura"
                        src={urlImagen}
                        alt={`Imagen de ${producto.nombre}`}
                        loading="lazy"
                        width={48}
                        height={48}
                      />
                    ) : (
                      <span className="admin-nota">Sin imagen guardada</span>
                    )}
                  </td>
                  <td>{formatearPrecio(producto.precio_cop)}</td>
                  <td>{producto.genero}</td>
                  <td>{ETIQUETA_ESTILO[producto.estilo]}</td>
                  <td>{producto.activo ? 'Sí' : 'No'}</td>
                  <td>
                    <div className="admin-acciones">
                      <button
                        type="button"
                        onClick={() => void empezarEdicionDashboard(producto)}
                      >
                        Editar
                      </button>
                      <button type="button" onClick={() => void alternar(producto)}>
                        {producto.activo ? 'Desactivar' : 'Activar'}
                      </button>
                      <button type="button" onClick={() => void eliminar(producto)}>
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {!cargando && filtrados.length === 0 ? (
              <tr>
                <td colSpan={7}>No hay productos que coincidan.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {editando ? (
        <>
          {cargandoEditor ? <p role="status">Cargando detalles del producto…</p> : null}
          <ProductoEditor
            editando={editando}
            form={form}
            tallasDisponibles={tallasDisponibles}
            tipos={tipos}
            variantes={variantes}
            combinacionesGuardadas={combinaciones}
            imagenes={imagenes}
            archivos={archivos}
            guardando={estado.guardando}
            idGuardado={estado.idGuardado}
            publicado={estado.publicado}
            resultados={estado.resultados}
            pendientes={pendientes}
            onActualizar={actualizar}
            onAlternarTalla={alternarTalla}
            onTodas={marcarTodas}
            onAnadirTalla={anadirTallaPersonalizada}
            onQuitarTalla={quitarTallaPersonalizada}
            onAnadirCombinacion={anadirCombinacion}
            onActualizarCombinacion={actualizarCombinacion}
            onMoverCombinacion={moverCombinacion}
            onQuitarCombinacion={quitarCombinacion}
            onVariantes={setVariantes}
            onImagenes={setImagenes}
            onArchivos={onArchivos}
            onError={setError}
            onGuardar={(evento) => void guardarDashboard(evento)}
            onPublicar={() => void publicarDashboard()}
            onReintentar={(pendientesActuales) => void reintentarDashboard(pendientesActuales)}
            onCancelar={() => {
              limpiar()
              onArchivos([])
              cerrar()
            }}
          />
        </>
      ) : null}
    </section>
  )
}
