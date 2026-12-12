import type {
  FiltrosCatalogo,
  ProductoDetalle,
  ProductoList,
  RespuestaPaginada,
} from './types'

/**
 * Origen de la API sin `/api` (p. ej. `https://api.drakoshoes.com`).
 * En desarrollo queda vacío y se usa el proxy de Vite en `/api`.
 */
export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

const API_BASE = API_ORIGIN ? `${API_ORIGIN}/api` : '/api'
const HOSTS_BACKEND = new Set(['localhost', '127.0.0.1'])

/**
 * `_url_absoluta` del serializer devuelve http://127.0.0.1:8000/media/... en dev.
 * Convertimos esa URL en ruta relativa para que pase por el proxy de Vite.
 * En producción (R2 u otro origen) se devuelve la URL original.
 */
export function rutaLocal(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url, window.location.origin)
    const esBackendLocal =
      HOSTS_BACKEND.has(parsed.hostname) && parsed.port === '8000'
    return esBackendLocal ? `${parsed.pathname}${parsed.search}${parsed.hash}` : url
  } catch {
    return url
  }
}

export class ApiError extends Error {
  readonly status?: number

  constructor(mensaje: string, status?: number) {
    super(mensaje)
    this.name = 'ApiError'
    this.status = status
  }
}

export function esAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

async function pedir<T>(url: string, signal?: AbortSignal): Promise<T> {
  let respuesta: Response
  try {
    respuesta = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    if (esAbort(error)) throw error
    throw new ApiError('No se pudo conectar con el catálogo.')
  }

  if (!respuesta.ok) {
    const mensaje =
      respuesta.status === 404
        ? 'No encontramos este producto.'
        : `No se pudo cargar la información (HTTP ${respuesta.status}).`
    throw new ApiError(mensaje, respuesta.status)
  }

  try {
    return (await respuesta.json()) as T
  } catch {
    throw new ApiError('La respuesta del catálogo no es válida.')
  }
}

/**
 * El backend no expone `ordering`: el orden por precio se aplica en local.
 * Sí expone `genero`, `talla`, `tipo`, `color`, `estilo`, `min_price`,
 * `max_price` y `page`. Los extremos de precio son inclusivos (gte/lte).
 * Las marcas son dato interno: no hay endpoint público ni filtro `marca`.
 */
export function construirQuery(
  filtros: FiltrosCatalogo,
  pagina = 1,
): string {
  const params = new URLSearchParams()
  if (filtros.genero) params.set('genero', filtros.genero)
  if (filtros.talla) params.set('talla', filtros.talla)
  if (filtros.color) params.set('color', filtros.color)
  if (filtros.estilo) params.set('estilo', filtros.estilo)

  if (filtros.precio === 'hasta-100000') params.set('max_price', '100000')
  if (filtros.precio === '100000-150000') {
    params.set('min_price', '100000')
    params.set('max_price', '150000')
  }
  if (filtros.precio === '150000-mas') params.set('min_price', '150000')
  if (pagina > 1) params.set('page', String(pagina))

  const query = params.toString()
  return query ? `?${query}` : ''
}

export function leerPagina(search: string): number {
  const valor = Number(new URLSearchParams(search).get('page') ?? '1')
  return Number.isFinite(valor) && valor > 0 ? Math.floor(valor) : 1
}

function normalizarProducto(producto: ProductoList): ProductoList {
  return {
    ...producto,
    imagen_principal: rutaLocal(producto.imagen_principal),
  }
}

function normalizarPagina(
  pagina: RespuestaPaginada<ProductoList>,
): RespuestaPaginada<ProductoList> {
  return { ...pagina, results: pagina.results.map(normalizarProducto) }
}

function normalizarDetalle(detalle: ProductoDetalle): ProductoDetalle {
  return {
    ...detalle,
    imagen_principal: rutaLocal(detalle.imagen_principal),
    imagenes: detalle.imagenes.map((imagen) => ({
      ...imagen,
      url: rutaLocal(imagen.url) ?? '',
    })),
  }
}

export async function listarProductos(
  query: string,
  signal?: AbortSignal,
): Promise<RespuestaPaginada<ProductoList>> {
  const pagina = await pedir<RespuestaPaginada<ProductoList>>(
    `${API_BASE}/products/${query}`,
    signal,
  )
  return normalizarPagina(pagina)
}

let tallasCache: string[] | null = null
let tallasEnVuelo: Promise<string[]> | null = null

function normalizarTallas(tallas: string[]): string[] {
  const vistas = new Set<string>()
  const resultado: string[] = []
  for (const talla of tallas) {
    const limpia = talla.trim().replace(/\s+/g, ' ')
    if (!limpia) continue
    const clave = limpia.toLowerCase()
    if (vistas.has(clave)) continue
    vistas.add(clave)
    resultado.push(limpia)
  }
  return resultado
}

/**
 * Caché de sesión: se comparte solo la promesa de red y se guarda únicamente
 * el resultado exitoso. La petición de módulo NO acepta el signal del
 * componente; no se invalida tras cambios admin.
 */
export async function listarTallas(): Promise<string[]> {
  if (tallasCache) return tallasCache
  if (!tallasEnVuelo) {
    tallasEnVuelo = pedir<{ tallas: string[] }>(`${API_BASE}/product-tallas/`)
      .then((respuesta) => {
        tallasCache = normalizarTallas(respuesta.tallas)
        return tallasCache
      })
      .finally(() => {
        tallasEnVuelo = null
      })
  }
  return tallasEnVuelo
}

export async function listarSiguiente(
  next: string,
  signal?: AbortSignal,
): Promise<RespuestaPaginada<ProductoList>> {
  const pagina = await pedir<RespuestaPaginada<ProductoList>>(
    rutaLocal(next) ?? next,
    signal,
  )
  return normalizarPagina(pagina)
}

export async function obtenerProducto(
  slug: string,
  signal?: AbortSignal,
): Promise<ProductoDetalle> {
  const detalle = await pedir<ProductoDetalle>(
    `${API_BASE}/products/${encodeURIComponent(slug)}/`,
    signal,
  )
  return normalizarDetalle(detalle)
}
