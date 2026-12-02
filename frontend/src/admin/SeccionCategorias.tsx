/** Categorías del dashboard: Género + Estilo en fieldsets visibles. */

import type { EstiloProducto } from '../types'
import { ESTILOS, ETIQUETA_ESTILO } from '../types'

const GENEROS = [
  { valor: 'HOMBRE', etiqueta: 'Hombre' },
  { valor: 'MUJER', etiqueta: 'Mujer' },
  { valor: 'UNISEX', etiqueta: 'Unisex' },
]

interface Props {
  genero: string
  estilo: EstiloProducto
  onGenero: (valor: string) => void
  onEstilo: (valor: EstiloProducto) => void
}

export function SeccionCategorias({ genero, estilo, onGenero, onEstilo }: Props) {
  return (
    <fieldset className="admin-formulario__seccion">
      <legend>Categorías</legend>
      <div className="admin-categorias">
        <fieldset className="admin-categorias__grupo">
          <legend>Género</legend>
          <div className="admin-categorias__opciones">
            {GENEROS.map((opcion) => (
              <label
                className="admin-categorias__opcion"
                htmlFor={`pe-genero-${opcion.valor}`}
                key={opcion.valor}
              >
                <input
                  id={`pe-genero-${opcion.valor}`}
                  type="radio"
                  name="pe-genero"
                  value={opcion.valor}
                  checked={genero === opcion.valor}
                  onChange={() => onGenero(opcion.valor)}
                />
                <span>{opcion.etiqueta}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="admin-categorias__grupo">
          <legend>Estilo</legend>
          <div className="admin-categorias__opciones">
            {ESTILOS.map((valor) => (
              <label
                className="admin-categorias__opcion"
                htmlFor={`pe-estilo-${valor}`}
                key={valor}
              >
                <input
                  id={`pe-estilo-${valor}`}
                  type="radio"
                  name="pe-estilo"
                  value={valor}
                  checked={estilo === valor}
                  onChange={() => onEstilo(valor)}
                />
                <span>{ETIQUETA_ESTILO[valor]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </fieldset>
  )
}
