/** Tallas del alta: multi-check CO + literales del borrador, mini-form y rescate legacy. */

import { useEffect, useRef, useState } from 'react'
import type { VarianteAdmin } from './apiAdmin'
import { PanelVariantes } from './AdminVariantes'
import type { ResultadoAltaTalla } from './useProductoEditor'

interface Props {
  seleccionadas: string[]
  tallasDisponibles: string[]
  tallasPersonalizadas: string[]
  onAlternar: (talla: string, marcada: boolean) => void
  onTodas: () => void
  onAnadir: (talla: string) => ResultadoAltaTalla
  onQuitar: (talla: string) => void
  productoId: number | null
  variantes: VarianteAdmin[]
  onVariantes: (variantes: VarianteAdmin[]) => void
  onError: (mensaje: string) => void
}

const ID_ERROR = 'pe-talla-nueva-error'
const ERROR_LONGITUD = 'La talla no puede superar los 20 caracteres.'

/** Espejo de `normalizarTalla` en `useProductoEditor.ts` (trim + colapsar espacios). */
function excedeLongitud(valor: string): boolean {
  return valor.trim().replace(/\s+/g, ' ').length > 20
}

export function SeccionTallas({
  seleccionadas,
  tallasDisponibles,
  tallasPersonalizadas,
  onAlternar,
  onTodas,
  onAnadir,
  onQuitar,
  productoId,
  variantes,
  onVariantes,
  onError,
}: Props) {
  const [entrada, setEntrada] = useState('')
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const focoPendiente = useRef<string | null>(null)
  const casillas = useRef(new Map<string, HTMLInputElement>())

  useEffect(() => {
    const talla = focoPendiente.current
    if (!talla) return
    focoPendiente.current = null
    casillas.current.get(talla)?.focus()
  }, [tallasDisponibles])

  const marcadas = tallasDisponibles.filter((talla) => seleccionadas.includes(talla))
  const todas = tallasDisponibles.length > 0 && marcadas.length === tallasDisponibles.length

  function anadir(): void {
    const resultado = onAnadir(entrada)
    if (!resultado.ok) {
      setAviso('')
      setError(resultado.mensaje)
      return
    }
    setError('')
    setAviso(resultado.mensaje)
    setEntrada('')
    focoPendiente.current = resultado.talla ?? null
  }

  return (
    <fieldset className="admin-formulario__seccion">
      <legend>Tallas</legend>
      <p className="admin-nota">
        Marca tallas colombianas o añade una talla literal. «Todas las tallas»
        incluye también las literales del borrador; no modifica «Otra» ni las
        tallas US heredadas.
      </p>
      <div className="admin-tallas__barra">
        <button
          className="boton boton--secundario"
          type="button"
          aria-pressed={todas}
          onClick={onTodas}
        >
          Todas las tallas
        </button>
        <p className="admin-tallas__contador" role="status" aria-live="polite">
          {marcadas.length} de {tallasDisponibles.length}
        </p>
      </div>
      <div className="admin-tallas__opciones">
        {tallasDisponibles.map((talla, indice) => {
          const id = `pe-talla-opcion-${indice}`
          const esPersonalizada = tallasPersonalizadas.includes(talla)
          return (
            <div className="admin-tallas__opcion" key={talla}>
              <label htmlFor={id}>
                <input
                  id={id}
                  ref={(elemento) => {
                    if (elemento) casillas.current.set(talla, elemento)
                    else casillas.current.delete(talla)
                  }}
                  type="checkbox"
                  checked={seleccionadas.includes(talla)}
                  onChange={(evento) => onAlternar(talla, evento.target.checked)}
                />
                <span>{talla}</span>
              </label>
              {esPersonalizada ? (
                <button
                  type="button"
                  aria-label={`Quitar talla ${talla} del borrador`}
                  onClick={() => {
                    onQuitar(talla)
                    setError('')
                    setAviso(`Talla "${talla}" quitada del borrador.`)
                  }}
                >
                  Quitar talla {talla}
                </button>
              ) : null}
            </div>
          )
        })}
      </div>

      <div className="admin-tallas__alta" role="group" aria-label="Añadir una talla">
        <div className="campo">
          <label htmlFor="pe-talla-nueva">Nueva talla</label>
          <input
            id="pe-talla-nueva"
            value={entrada}
            placeholder="Ej. 39.5"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? ID_ERROR : undefined}
            onChange={(evento) => {
              const valor = evento.target.value
              setEntrada(valor)
              if (excedeLongitud(valor)) {
                setError(ERROR_LONGITUD)
                return
              }
              setError((actual) => (actual === ERROR_LONGITUD ? '' : actual))
            }}
            onKeyDown={(evento) => {
              if (evento.key !== 'Enter') return
              evento.preventDefault()
              anadir()
            }}
          />
          <span className="admin-nota" id="pe-talla-nueva-nota">
            Hasta 20 caracteres. Queda marcada y se guarda como variante de este
            producto.
          </span>
        </div>
        <button className="boton boton--secundario" type="button" onClick={anadir}>
          Añadir talla
        </button>
      </div>
      {error ? (
        <p className="admin-error" id={ID_ERROR} role="alert">
          {error}
        </p>
      ) : null}
      <p className="admin-nota" role="status" aria-live="polite">
        {aviso}
      </p>

      <div className="admin-seccion__cabecera">
        <h3 className="admin-subtitulo">Otra y tallas heredadas</h3>
      </div>
      <PanelVariantes
        productoId={productoId}
        variantes={variantes}
        onVariantes={onVariantes}
        onError={onError}
        permitirCatalogo={false}
        idPrefijo="pe-variante"
      />
    </fieldset>
  )
}
