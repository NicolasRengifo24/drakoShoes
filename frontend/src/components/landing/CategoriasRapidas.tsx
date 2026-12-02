import { ESTILOS, ETIQUETA_ESTILO } from '../../types'
import type { EstiloProducto } from '../../types'

const GENEROS = [
  { valor: '', etiqueta: 'Todas' },
  { valor: 'HOMBRE', etiqueta: 'Hombre' },
  { valor: 'MUJER', etiqueta: 'Mujer' },
  { valor: 'UNISEX', etiqueta: 'Unisex' },
]

/** Atajos de género y estilo: aplican filtros públicos y bajan al catálogo. */
export function CategoriasRapidas({
  generoActual,
  estiloActual,
  onSeleccionar,
  onSeleccionarEstilo,
}: {
  generoActual: string
  estiloActual: EstiloProducto | ''
  onSeleccionar: (genero: string) => void
  onSeleccionarEstilo: (estilo: EstiloProducto | '') => void
}) {
  return (
    <div className="categorias reveal" id="categorias" data-reveal>
      <p className="categorias__titulo" id="categorias-titulo">
        Categorías
      </p>

      <div role="group" aria-labelledby="categorias-genero">
        <p className="categorias__subtitulo" id="categorias-genero">
          Género
        </p>
        <div className="categorias__chips">
          {GENEROS.map((categoria) => (
            <button
              key={categoria.valor || 'todas'}
              type="button"
              className="chip chip--categoria"
              aria-pressed={generoActual === categoria.valor}
              onClick={() => onSeleccionar(categoria.valor)}
            >
              {categoria.etiqueta}
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-labelledby="categorias-estilo">
        <p className="categorias__subtitulo" id="categorias-estilo">
          Estilo
        </p>
        <div className="categorias__chips">
          <button
            type="button"
            className="chip chip--categoria"
            aria-pressed={estiloActual === ''}
            onClick={() => onSeleccionarEstilo('')}
          >
            Todos
          </button>
          {ESTILOS.map((estilo) => (
            <button
              key={estilo}
              type="button"
              className="chip chip--categoria"
              aria-pressed={estiloActual === estilo}
              onClick={() => onSeleccionarEstilo(estilo)}
            >
              {ETIQUETA_ESTILO[estilo]}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
