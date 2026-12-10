/** Combinaciones de color del dashboard: una principal + imágenes por combinación. */

import { useState } from 'react'
import { hexColor } from '../colores'
import type { CombinacionAdmin, ImagenAdmin } from './apiAdmin'
import { SeccionImagenes } from './SeccionImagenes'
import {
  claveCombinacion,
  type BorradorCombinacion,
  type ImagenPendiente,
  type ResultadoCombinacion,
} from './useProductoEditor'

interface Props {
  combinaciones: BorradorCombinacion[]
  combinacionesGuardadas: CombinacionAdmin[]
  productoId: number | null
  imagenes: ImagenAdmin[]
  archivos: ImagenPendiente[]
  onAnadir: (nombre: string) => ResultadoCombinacion
  onActualizar: (
    localId: string,
    cambios: Partial<Pick<BorradorCombinacion, 'nombre' | 'es_principal' | 'orden'>>,
  ) => ResultadoCombinacion
  onMover: (localId: string, direccion: -1 | 1) => void
  onQuitar: (localId: string) => ResultadoCombinacion
  onImagenes: (imagenes: ImagenAdmin[]) => void
  onArchivos: (archivos: ImagenPendiente[]) => void
  onError: (mensaje: string) => void
}

const ID_NUEVA_ERROR = 'pe-combinacion-nueva-error'
const ERROR_LONGITUD = 'La combinación no puede superar los 60 caracteres.'

function longitud(valor: string): number {
  return valor.trim().replace(/\s+/g, ' ').length
}

function idServidor(
  combinacion: BorradorCombinacion,
  guardadas: CombinacionAdmin[],
): number | null {
  const porId = guardadas.find((guardada) => guardada.id === combinacion.id)
  if (porId) return porId.id
  const porNombre = guardadas.find(
    (guardada) =>
      claveCombinacion(guardada.nombre) === claveCombinacion(combinacion.nombre),
  )
  return porNombre?.id ?? null
}

function colorDe(nombre: string): string {
  return hexColor(nombre.split('/')[0]?.trim() ?? nombre) ?? hexColor(nombre.trim()) ?? '#8a8a8a'
}

/** Espejo de `SeccionTallas`: alta local, sin id de servidor hasta guardar. */
export function SeccionCombinaciones({
  combinaciones,
  combinacionesGuardadas,
  productoId,
  imagenes,
  archivos,
  onAnadir,
  onActualizar,
  onMover,
  onQuitar,
  onImagenes,
  onArchivos,
  onError,
}: Props) {
  const [entrada, setEntrada] = useState('')
  const [aviso, setAviso] = useState('')
  const [errorNueva, setErrorNueva] = useState('')
  const [erroresFila, setErroresFila] = useState<Record<string, string>>({})

  function aplicar(resultado: ResultadoCombinacion, localId?: string): boolean {
    if (!resultado.ok) {
      setAviso('')
      if (localId) {
        setErroresFila((actuales) => ({ ...actuales, [localId]: resultado.mensaje }))
      } else {
        setErrorNueva(resultado.mensaje)
      }
      return false
    }
    setErrorNueva('')
    if (localId) {
      setErroresFila((actuales) => {
        const siguientes = { ...actuales }
        delete siguientes[localId]
        return siguientes
      })
    }
    setAviso(resultado.mensaje)
    onError('')
    return true
  }

  function anadir(): void {
    if (!aplicar(onAnadir(entrada))) return
    setEntrada('')
  }

  function quitar(combinacion: BorradorCombinacion): void {
    if (!window.confirm(`¿Quitar la combinación "${combinacion.nombre}" del borrador?`)) {
      return
    }
    const restantes = combinaciones.filter(
      (restante) => restante.localId !== combinacion.localId,
    )
    const nuevaPrincipal = restantes.find((restante) => restante.es_principal) ?? restantes[0]
    if (aplicar(onQuitar(combinacion.localId), combinacion.localId)) {
      onArchivos(
        archivos.filter((archivo) => archivo.combinacionLocalId !== combinacion.localId),
      )
      if (combinacion.es_principal && nuevaPrincipal) {
        setAviso(
          `Combinación "${combinacion.nombre}" quitada; nueva principal: "${nuevaPrincipal.nombre}".`,
        )
      }
    }
  }

  function mover(localId: string, direccion: -1 | 1): void {
    onMover(localId, direccion)
  }

  const principales = combinaciones.filter((combinacion) => combinacion.es_principal).length

  return (
    <fieldset className="admin-formulario__seccion">
      <legend>Combinaciones de color</legend>
      <p className="admin-nota">
        Nombre visible para el cliente (ej. “Negro/Rojo”, “Blanco/Azul”). Debe haber una sola
        combinación principal: define portada y la que se muestra primero en el detalle.
      </p>
      <p className="admin-nota" role="status" aria-live="polite">
        {principales === 1
          ? `${combinaciones.length} combinación(es) · principal definida.`
          : 'Selecciona una combinación principal.'}
      </p>

      <div className="admin-tallas__alta" role="group" aria-label="Añadir una combinación">
        <div className="campo">
          <label htmlFor="pe-combinacion-nueva">Nueva combinación</label>
          <input
            id="pe-combinacion-nueva"
            value={entrada}
            maxLength={60}
            placeholder="Ej. Negro/Rojo"
            aria-invalid={errorNueva ? true : undefined}
            aria-describedby={errorNueva ? ID_NUEVA_ERROR : 'pe-combinacion-nueva-nota'}
            onChange={(evento) => {
              const valor = evento.target.value
              setEntrada(valor)
              if (longitud(valor) > 60) {
                setErrorNueva(ERROR_LONGITUD)
                return
              }
              setErrorNueva((actual) => (actual === ERROR_LONGITUD ? '' : actual))
            }}
            onKeyDown={(evento) => {
              if (evento.key !== 'Enter') return
              evento.preventDefault()
              anadir()
            }}
          />
          <span className="admin-nota" id="pe-combinacion-nueva-nota">
            Máx. 60 caracteres. Se guarda al guardar el producto.
          </span>
        </div>
        <button className="boton boton--secundario" type="button" onClick={anadir}>
          Añadir combinación
        </button>
      </div>
      {errorNueva ? (
        <p className="admin-error" id={ID_NUEVA_ERROR} role="alert">
          {errorNueva}
        </p>
      ) : null}
      <p className="admin-nota" role="status" aria-live="polite">
        {aviso}
      </p>

      <ul className="admin-combinaciones__lista">
        {combinaciones.map((combinacion, indice) => {
          const idError = `pe-combinacion-${combinacion.localId}-error`
          const combinacionId = idServidor(combinacion, combinacionesGuardadas)
          const imagenesDeCombinacion = imagenes.filter(
            (imagen) =>
              imagen.combinacion === combinacionId ||
              (combinacionId === null && imagen.combinacion === null),
          )
          const archivosDeCombinacion = archivos.filter(
            (archivo) => archivo.combinacionLocalId === combinacion.localId,
          )
          const totalImagenes = imagenesDeCombinacion.length + archivosDeCombinacion.length
          return (
            <li className="admin-combinaciones__item" key={combinacion.localId}>
              <div className="admin-combinaciones__cabecera">
                <span
                  className="color-dot"
                  style={{ backgroundColor: colorDe(combinacion.nombre) }}
                  aria-hidden="true"
                />
                <div className="campo admin-combinaciones__nombre">
                  <label htmlFor={`pe-combinacion-${indice}`}>
                    Combinación {indice + 1}
                  </label>
                  <input
                    id={`pe-combinacion-${indice}`}
                    key={`${combinacion.localId}-${combinacion.nombre}`}
                    defaultValue={combinacion.nombre}
                    maxLength={60}
                    placeholder="Ej. Negro/Rojo"
                    aria-invalid={erroresFila[combinacion.localId] ? true : undefined}
                    aria-describedby={
                      erroresFila[combinacion.localId] ? idError : undefined
                    }
                    onBlur={(evento) => {
                      const valor = evento.target.value
                      if (valor === combinacion.nombre) return
                      const resultado = onActualizar(combinacion.localId, {
                        nombre: valor,
                      })
                      if (!aplicar(resultado, combinacion.localId)) {
                        evento.target.value = combinacion.nombre
                      }
                    }}
                    onKeyDown={(evento) => {
                      if (evento.key !== 'Enter') return
                      evento.preventDefault()
                      evento.currentTarget.blur()
                    }}
                  />
                </div>
                <div className="campo campo--check admin-combinaciones__principal">
                  <label htmlFor={`pe-combinacion-principal-${indice}`}>
                    <input
                      id={`pe-combinacion-principal-${indice}`}
                      type="radio"
                      name="combinacion-principal"
                      checked={combinacion.es_principal}
                      onChange={() => {
                        if (combinacion.es_principal) return
                        aplicar(
                          onActualizar(combinacion.localId, { es_principal: true }),
                          combinacion.localId,
                        )
                      }}
                    />
                    Principal
                  </label>
                </div>
                <div className="admin-combinaciones__acciones-fila">
                  <button
                    className="boton boton--secundario"
                    type="button"
                    aria-label={`Subir combinación ${combinacion.nombre || indice + 1}`}
                    disabled={indice === 0}
                    onClick={() => mover(combinacion.localId, -1)}
                  >
                    ↑
                  </button>
                  <button
                    className="boton boton--secundario"
                    type="button"
                    aria-label={`Bajar combinación ${combinacion.nombre || indice + 1}`}
                    disabled={indice === combinaciones.length - 1}
                    onClick={() => mover(combinacion.localId, 1)}
                  >
                    ↓
                  </button>
                  <button
                    className="boton boton--secundario"
                    type="button"
                    onClick={() => quitar(combinacion)}
                  >
                    Quitar
                  </button>
                </div>
              </div>
              {erroresFila[combinacion.localId] ? (
                <p className="admin-error" id={idError} role="alert">
                  {erroresFila[combinacion.localId]}
                </p>
              ) : null}
              <details className="admin-combinaciones__imagenes" open={combinacion.es_principal}>
                <summary>
                  Imágenes de {combinacion.nombre || 'esta combinación'} ({totalImagenes})
                  {totalImagenes === 0 ? ' — sin imágenes' : ''}
                </summary>
                <SeccionImagenes
                  productoId={productoId}
                  combinacionId={combinacionId}
                  combinacionLocalId={combinacion.localId}
                  combinacionNombre={combinacion.nombre}
                  imagenes={imagenesDeCombinacion}
                  onImagenes={onImagenes}
                  archivos={archivosDeCombinacion}
                  onArchivos={(siguientes) => {
                    const ajenas = archivos.filter(
                      (archivo) => archivo.combinacionLocalId !== combinacion.localId,
                    )
                    onArchivos([...ajenas, ...siguientes])
                  }}
                  onError={onError}
                />
              </details>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
