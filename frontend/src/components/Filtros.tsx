import { useEffect, useId, useRef, useState } from 'react'
import { COLORES, hexColor } from '../colores'
import { TALLAS_CO, TALLAS_US } from '../tallas'
import { ESTILOS, ETIQUETA_ESTILO } from '../types'
import type { EstiloProducto, FiltrosCatalogo, RangoPrecio } from '../types'

/** Deduplica por talla ignorando mayúsculas y espacios, sin tocar constantes. */
function otrasTallas(tallasDisponibles: string[]): string[] {
  const vistas = new Set(
    [...TALLAS_CO, ...TALLAS_US].map((talla) => talla.replace(/\s/g, '').toLowerCase()),
  )
  const otras: string[] = []
  for (const valor of tallasDisponibles) {
    const talla = valor.trim().replace(/\s+/g, ' ')
    const clave = talla.replace(/\s/g, '').toLowerCase()
    if (!talla || vistas.has(clave)) continue
    vistas.add(clave)
    otras.push(talla)
  }
  return otras
}

function useEsMovil(): boolean {
  const [esMovil, setEsMovil] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches,
  )

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)')
    const actualizar = () => setEsMovil(media.matches)
    media.addEventListener('change', actualizar)
    return () => media.removeEventListener('change', actualizar)
  }, [])

  return esMovil
}

export function Filtros({
  filtros,
  tallasDisponibles,
  onChange,
  abierto,
  onAbrir,
  onCerrar,
  hayFiltros,
}: {
  filtros: FiltrosCatalogo
  tallasDisponibles: string[]
  onChange: (filtros: FiltrosCatalogo) => void
  abierto: boolean
  onAbrir: () => void
  onCerrar: () => void
  hayFiltros: boolean
}) {
  const id = useId()
  const idPanel = `${id}-panel`
  const esMovil = useEsMovil()
  const panelRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const cerrarRef = useRef(onCerrar)

  useEffect(() => {
    cerrarRef.current = onCerrar
  }, [onCerrar])

  useEffect(() => {
    if (!abierto || !esMovil) return
    const panel = panelRef.current
    const toggle = toggleRef.current
    if (!panel) return

    panel.querySelector<HTMLElement>('select, button')?.focus()

    const alPulsarTecla = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        cerrarRef.current()
        return
      }
      if (event.key !== 'Tab') return

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), select:not([disabled]), input:not([disabled]), a[href]',
        ),
      )
      if (focusables.length === 0) return

      const primero = focusables[0]
      const ultimo = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === primero) {
        event.preventDefault()
        ultimo.focus()
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault()
        primero.focus()
      }
    }

    document.addEventListener('keydown', alPulsarTecla)
    return () => {
      document.removeEventListener('keydown', alPulsarTecla)
      if (esMovil) toggle?.focus()
    }
  }, [abierto, esMovil])

  const otras = otrasTallas(tallasDisponibles)

  const actualizar = (parcial: Partial<FiltrosCatalogo>) => {
    onChange({ ...filtros, ...parcial })
  }

  const limpiar = () => {
    onChange({ genero: '', talla: '', precio: '', color: '', estilo: '' })
  }

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        className="boton boton--secundario filtros__toggle"
        aria-expanded={abierto}
        aria-controls={idPanel}
        onClick={abierto ? onCerrar : onAbrir}
      >
        Filtros{hayFiltros ? ' (activos)' : ''}
      </button>

      <aside
        ref={panelRef}
        id={idPanel}
        className={`filtros${abierto ? ' filtros--abierto' : ''}`}
        aria-label="Filtros de catálogo"
        inert={esMovil && !abierto}
      >
        <div className="filtros__cabecera">
          <h2>Filtros</h2>
          <button
            type="button"
            className="filtros__cerrar"
            aria-label="Cerrar filtros"
            onClick={onCerrar}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="campo">
          <label htmlFor={`${id}-genero`}>Género</label>
          <select
            id={`${id}-genero`}
            value={filtros.genero}
            onChange={(event) => actualizar({ genero: event.target.value })}
          >
            <option value="">Todos</option>
            <option value="HOMBRE">Hombre</option>
            <option value="MUJER">Mujer</option>
            <option value="UNISEX">Unisex</option>
          </select>
        </div>

        <div className="campo">
          <label htmlFor={`${id}-talla`}>Talla</label>
          <select
            id={`${id}-talla`}
            value={filtros.talla}
            onChange={(event) => actualizar({ talla: event.target.value })}
          >
            <option value="">Todas</option>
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
            {otras.length > 0 ? (
              <optgroup label="Otras tallas">
                {otras.map((talla) => (
                  <option key={`OTRA-${talla}`} value={talla}>
                    {talla}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </div>

        <div className="campo">
          <label htmlFor={`${id}-precio`}>Precio</label>
          <select
            id={`${id}-precio`}
            value={filtros.precio}
            onChange={(event) =>
              actualizar({ precio: event.target.value as RangoPrecio })
            }
          >
            <option value="">Todos los precios</option>
            <option value="hasta-100000">Hasta $100.000</option>
            <option value="100000-150000">$100.000–$150.000</option>
            <option value="150000-mas">$150.000+</option>
          </select>
        </div>

        <div className="campo">
          <label htmlFor={`${id}-color`}>Color</label>
          <div className="campo__color">
            <select
              id={`${id}-color`}
              value={filtros.color}
              onChange={(event) => actualizar({ color: event.target.value })}
            >
              <option value="">Todos los colores</option>
              {COLORES.map((color) => (
                <option key={color.nombre} value={color.nombre}>
                  {color.nombre}
                </option>
              ))}
            </select>
            {hexColor(filtros.color) ? (
              <span
                className="muestra-color"
                style={{ backgroundColor: hexColor(filtros.color) }}
                aria-hidden="true"
              />
            ) : null}
          </div>
        </div>

        <div className="campo">
          <label htmlFor={`${id}-estilo`}>Estilo</label>
          <select
            id={`${id}-estilo`}
            value={filtros.estilo}
            onChange={(event) =>
              actualizar({ estilo: event.target.value as EstiloProducto | '' })
            }
          >
            <option value="">Todos los estilos</option>
            {ESTILOS.map((estilo) => (
              <option key={estilo} value={estilo}>
                {ETIQUETA_ESTILO[estilo]}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="boton boton--secundario filtros__limpiar"
          disabled={!hayFiltros}
          onClick={limpiar}
        >
          Limpiar filtros
        </button>

        <p className="filtros__nota">
          Rangos de talla: CO 36–45, US 6–12 y otras tallas publicadas. El color
          principal y el secundario se incluyen en la búsqueda.
        </p>
      </aside>
    </>
  )
}
