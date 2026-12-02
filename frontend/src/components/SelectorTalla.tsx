import type { Talla } from '../types'

export function SelectorTalla({
  tallas,
  escala,
  seleccionada,
  onChange,
}: {
  tallas: Talla[]
  escala: string
  seleccionada: string
  onChange: (talla: string) => void
}) {
  const sufijo = escala === 'CO' || escala === 'US' ? ` (${escala})` : ''

  return (
    <fieldset className="selector-talla">
      <legend>Talla{sufijo} (opcional)</legend>
      {tallas.length === 0 ? (
        <p className="selector-talla__vacio">
          No hay tallas registradas para este producto.
        </p>
      ) : null}
      <div className="selector-talla__opciones">
        <label className="selector-talla__opcion">
          <input
            type="radio"
            name="talla"
            value=""
            checked={seleccionada === ''}
            onChange={() => onChange('')}
          />
          <span>Sin talla</span>
        </label>
        {tallas.map((talla) => (
          <label className="selector-talla__opcion" key={talla.id}>
            <input
              type="radio"
              name="talla"
              value={talla.talla}
              checked={seleccionada === talla.talla}
              onChange={() => onChange(talla.talla)}
            />
            <span>{talla.talla}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
