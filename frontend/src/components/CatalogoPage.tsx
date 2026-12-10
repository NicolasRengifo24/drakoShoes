import { useEffect, useMemo, useRef, useState } from 'react'
import {
  construirQuery,
  esAbort,
  leerPagina,
  listarProductos,
  listarTallas,
} from '../api'
import { COLORES, hexColor } from '../colores'
import type { Navegar } from '../navegacion'
import { TALLAS_CO, TALLAS_US } from '../tallas'
import { ESTILOS, ETIQUETA_ESTILO } from '../types'
import type {
  EstiloProducto,
  FiltrosCatalogo,
  OrdenPrecio,
  ProductoList,
  RangoPrecio,
  RespuestaPaginada,
} from '../types'
import { Empty, ErrorState, Loading, NoResults } from './Estados'
import { Filtros } from './Filtros'
import { ProductCard } from './ProductCard'
import { CategoriasRapidas } from './landing/CategoriasRapidas'
import { Destacados } from './landing/Destacados'
import { ExplorarLanding } from './landing/ExplorarLanding'
import { Hero } from './landing/Hero'
import { useReveal } from '../hooks/useReveal'

const GENEROS = new Set(['HOMBRE', 'MUJER', 'UNISEX'])
const NOMBRES_COLOR = new Set<string>(COLORES.map((color) => color.nombre))
const RANGOS = new Set<RangoPrecio>([
  'hasta-100000',
  '100000-150000',
  '150000-mas',
])

const ETIQUETA_GENERO: Record<string, string> = {
  HOMBRE: 'Hombre',
  MUJER: 'Mujer',
  UNISEX: 'Unisex',
}

const ETIQUETA_PRECIO: Record<RangoPrecio, string> = {
  '': '',
  'hasta-100000': 'Hasta $100.000',
  '100000-150000': '$100.000–$150.000',
  '150000-mas': '$150.000+',
}

/** La URL usa los mismos parámetros que la API, así que `popstate` restaura filtros. */
function leerFiltros(search: string): FiltrosCatalogo {
  const params = new URLSearchParams(search)
  const genero = params.get('genero') ?? ''
  const talla = (params.get('talla') ?? '').trim()
  const color = params.get('color') ?? ''
  const estiloParam = (params.get('estilo') ?? '').trim().toUpperCase()
  const estilo = ESTILOS.find((valor) => valor === estiloParam) ?? ''
  const min = params.get('min_price') ?? ''
  const max = params.get('max_price') ?? ''

  let precio: RangoPrecio = ''
  if (!min && max === '100000') precio = 'hasta-100000'
  else if (min === '100000' && max === '150000') precio = '100000-150000'
  else if (min === '150000' && !max) precio = '150000-mas'

  return {
    genero: GENEROS.has(genero) ? genero : '',
    // Espejo de `VarianteTalla.talla` (max_length=20): admite literales con
    // espacios o cualquier carácter, siempre que no esté vacía tras trim.
    talla: talla.length > 0 && talla.length <= 20 ? talla : '',
    precio: RANGOS.has(precio) ? precio : '',
    color: NOMBRES_COLOR.has(color) ? color : '',
    estilo,
  }
}

function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'Error desconocido.'
}

export function CatalogoPage({
  search,
  onFiltrosChange,
  navegar,
}: {
  search: string
  onFiltrosChange: (query: string) => void
  navegar: Navegar
}) {
  const filtros = useMemo(() => leerFiltros(search), [search])
  const paginaActual = useMemo(() => leerPagina(search), [search])
  const hayFiltros = Boolean(
    filtros.genero || filtros.talla || filtros.precio || filtros.color || filtros.estilo,
  )

  const [productos, setProductos] = useState<ProductoList[]>([])
  const [tallasPublicas, setTallasPublicas] = useState<string[]>([])
  const [count, setCount] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)
  const [orden, setOrden] = useState<OrdenPrecio>('relevancia')
  const [drawerAbierto, setDrawerAbierto] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const porPagina = 12
  const totalPaginas = Math.max(1, Math.ceil(count / porPagina))

  useReveal(mainRef)

  // El componente se remonta cuando cambia `search` (clave en App), por lo que
  // los estados ya arrancan limpios y no hace falta reiniciarlos aquí.
  useEffect(() => {
    const controller = new AbortController()

    listarProductos(construirQuery(leerFiltros(search), leerPagina(search)), controller.signal)
      .then((pagina: RespuestaPaginada<ProductoList>) => {
        setProductos(pagina.results)
        setCount(pagina.count)
      })
      .catch((causa: unknown) => {
        if (esAbort(causa)) return
        setError(mensajeError(causa))
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false)
      })

    return () => controller.abort()
  }, [search, intento])

  // Universo del selector: endpoint único de tallas activas con caché de
  // módulo. La petición no acepta el signal del componente; `activo` decide
  // si aplicamos el resultado o el fallback CO/US.
  useEffect(() => {
    let activo = true

    listarTallas()
      .then((tallas) => {
        if (activo) setTallasPublicas(tallas)
      })
      .catch(() => {
        if (activo) setTallasPublicas([...TALLAS_CO, ...TALLAS_US])
      })

    return () => {
      activo = false
    }
  }, [])

  const bajarAlCatalogo = () => {
    // La clave de App remonta la página al cambiar la query; esperamos al
    // siguiente frame para que el destino `#catalogo` ya exista.
    window.requestAnimationFrame(() => {
      const destino = document.getElementById('catalogo')
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      destino?.scrollIntoView({
        behavior: reduce ? 'auto' : 'smooth',
        block: 'start',
      })
    })
  }

  const cambiar = (parcial: Partial<FiltrosCatalogo>) => {
    onFiltrosChange(construirQuery({ ...filtros, ...parcial }, 1))
    setDrawerAbierto(false)
  }

  const seleccionarCategoria = (genero: string) => {
    cambiar({ genero })
    bajarAlCatalogo()
  }

  const seleccionarEstilo = (estilo: EstiloProducto | '') => {
    cambiar({ estilo })
    bajarAlCatalogo()
  }

  const limpiar = () =>
    cambiar({ genero: '', talla: '', precio: '', color: '', estilo: '' })

  const irAPagina = (pagina: number) => {
    const segura = Math.min(Math.max(1, pagina), totalPaginas)
    onFiltrosChange(construirQuery(filtros, segura))
    bajarAlCatalogo()
  }

  // El backend no soporta `ordering`: el orden se aplica solo a lo ya cargado.
  const productosVisibles = useMemo(() => {
    if (orden === 'relevancia') return productos
    const copia = [...productos].sort(
      (a, b) => Number(a.precio_cop) - Number(b.precio_cop),
    )
    return orden === 'asc' ? copia : copia.reverse()
  }, [productos, orden])

  const chips: {
    clave: string
    texto: string
    color?: string
    quitar: () => void
  }[] = []
  if (filtros.genero) {
    chips.push({
      clave: 'genero',
      texto: `Género: ${ETIQUETA_GENERO[filtros.genero] ?? filtros.genero}`,
      quitar: () => cambiar({ genero: '' }),
    })
  }
  if (filtros.talla) {
    chips.push({
      clave: 'talla',
      texto: `Talla: ${filtros.talla}`,
      quitar: () => cambiar({ talla: '' }),
    })
  }
  if (filtros.precio) {
    chips.push({
      clave: 'precio',
      texto: `Precio: ${ETIQUETA_PRECIO[filtros.precio]}`,
      quitar: () => cambiar({ precio: '' }),
    })
  }
  if (filtros.color) {
    chips.push({
      clave: 'color',
      texto: `Color: ${filtros.color}`,
      color: hexColor(filtros.color),
      quitar: () => cambiar({ color: '' }),
    })
  }
  if (filtros.estilo) {
    chips.push({
      clave: 'estilo',
      texto: `Estilo: ${ETIQUETA_ESTILO[filtros.estilo]}`,
      quitar: () => cambiar({ estilo: '' }),
    })
  }

  return (
    <main id="contenido" className="catalogo" ref={mainRef}>
      <Hero />

      <ExplorarLanding>
        <CategoriasRapidas
          generoActual={filtros.genero}
          estiloActual={filtros.estilo}
          onSeleccionar={seleccionarCategoria}
          onSeleccionarEstilo={seleccionarEstilo}
        />
        <Destacados navegar={navegar} />
      </ExplorarLanding>

      <section
        id="catalogo"
        className="catalogo__seccion"
        aria-labelledby="catalogo-titulo"
      >
        <div className="catalogo__intro">
          <h2 id="catalogo-titulo">Catálogo de zapatillas</h2>
          <p>Explora los modelos Drako y consulta disponibilidad por WhatsApp.</p>
        </div>

        <div className="catalogo__layout">
        <Filtros
          filtros={filtros}
          tallasDisponibles={tallasPublicas}
          onChange={cambiar}
          abierto={drawerAbierto}
          onAbrir={() => setDrawerAbierto(true)}
          onCerrar={() => setDrawerAbierto(false)}
          hayFiltros={hayFiltros}
        />

        <section className="catalogo__resultados" aria-label="Productos del catálogo">
          <div className="toolbar">
            <p className="toolbar__count" aria-live="polite">
              {count} {count === 1 ? 'resultado' : 'resultados'}
            </p>

            <div className="toolbar__acciones">
              {chips.length > 0 && (
                <ul className="chips" aria-label="Filtros activos">
                  {chips.map((chip) => (
                    <li key={chip.clave}>
                      <button
                        type="button"
                        className="chip"
                        aria-label={`Quitar filtro ${chip.texto}`}
                        onClick={chip.quitar}
                      >
                        {chip.color ? (
                          <span
                            className="color-dot color-dot--chip"
                            style={{ backgroundColor: chip.color }}
                            aria-hidden="true"
                          />
                        ) : null}
                        {chip.texto}
                        <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <label className="toolbar__orden" htmlFor="orden-precio">
                Ordenar por
                <select
                  id="orden-precio"
                  value={orden}
                  onChange={(event) => setOrden(event.target.value as OrdenPrecio)}
                >
                  <option value="relevancia">Relevancia</option>
                  <option value="asc">Precio: menor a mayor</option>
                  <option value="desc">Precio: mayor a menor</option>
                </select>
              </label>
            </div>
          </div>

          {cargando ? (
            <Loading />
          ) : error ? (
            <ErrorState
              mensaje={error}
              onReintentar={() => {
                setCargando(true)
                setIntento((valor) => valor + 1)
              }}
            />
          ) : count === 0 ? (
            hayFiltros ? (
              <NoResults onLimpiar={limpiar} />
            ) : (
              <Empty />
            )
          ) : (
            <>
              <ul className="productos-grid">
                {productosVisibles.map((producto) => (
                  <ProductCard
                    key={producto.id}
                    producto={producto}
                    navegar={navegar}
                  />
                ))}
              </ul>

              <nav className="paginacion" aria-label="Paginación de productos">
                <p className="paginacion__info">
                  Mostrando {productos.length} de {count} · Página {Math.min(paginaActual, totalPaginas)} de {totalPaginas}
                </p>
                {orden !== 'relevancia' && (
                  <p className="paginacion__nota">
                    El orden por precio se aplica a los productos de esta página.
                  </p>
                )}
                <div className="paginacion__controles">
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={() => irAPagina(paginaActual - 1)}
                    disabled={paginaActual <= 1}
                  >
                    Anterior
                  </button>
                  <span className="paginacion__estado" aria-live="polite">
                    {Math.min(paginaActual, totalPaginas)} / {totalPaginas}
                  </span>
                  <button
                    type="button"
                    className="boton boton--primario"
                    onClick={() => irAPagina(paginaActual + 1)}
                    disabled={paginaActual >= totalPaginas}
                  >
                    Siguiente
                  </button>
                </div>
              </nav>
            </>
          )}
        </section>
        </div>
      </section>
    </main>
  )
}
