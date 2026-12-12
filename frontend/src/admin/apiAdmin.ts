/** Cliente fetch del panel admin: sesión HttpOnly + CSRF cross-origin. */

import { API_ORIGIN } from '../api'
import type { CombinacionColor, EstiloProducto } from '../types'

export interface AdminUsuario {
  id: number
  username: string
  is_staff: boolean
}

export interface TipoProductoAdmin {
  id: number
  nombre: string
  slug: string
}

export interface CombinacionAdmin extends CombinacionColor {
  orden: number
}

export interface ProductoAdmin {
  id: number
  tipo_producto: number
  nombre: string
  slug: string
  descripcion: string
  genero: string
  estilo: EstiloProducto
  escala_talla: string
  precio_cop: string
  /** Derivada en servidor desde la combinación principal; solo lectura. */
  imagen_principal?: string | null
  combinaciones: CombinacionAdmin[]
  activo: boolean
  creado: string
  actualizado: string
}

export interface VarianteAdmin {
  id: number
  producto: number
  talla: string
  /** Mostrar/ocultar la talla en el catálogo; no es disponibilidad. */
  activo: boolean
}

export interface ImagenAdmin {
  id: number
  producto: number
  /** `null` solo en filas legacy de lectura; el admin nuevo siempre la exige. */
  combinacion: number | null
  archivo: string
  texto_alternativo: string
  orden: number
  es_principal: boolean
  url: string
}

export class ApiAdminError extends Error {
  readonly status?: number

  constructor(mensaje: string, status?: number) {
    super(mensaje)
    this.name = 'ApiAdminError'
    this.status = status
  }
}

export function mensajeDeError(fallo: unknown): string {
  return fallo instanceof ApiAdminError
    ? fallo.message
    : 'Ocurrió un error inesperado.'
}

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS', 'TRACE'])
const RUTAS_AUTENTICACION = new Set([
  '/api/admin/login/',
  '/api/admin/me/',
  '/api/admin/csrf/',
])

/** Resuelve una ruta relativa `/api/...` contra el origen configurado. */
function resolverRutaApi(ruta: string): string {
  if (/^https?:\/\//i.test(ruta)) return ruta
  const rutaNormalizada = ruta.startsWith('/') ? ruta : `/${ruta}`
  return API_ORIGIN ? `${API_ORIGIN}${rutaNormalizada}` : rutaNormalizada
}

type ManejadorNoAutorizado = () => void
let manejadorNoAutorizado: ManejadorNoAutorizado | null = null

/** Avisa a AdminApp cuando una petición admin recibe 401/403. */
export function registrarNoAutorizado(manejador: ManejadorNoAutorizado | null): void {
  manejadorNoAutorizado = manejador
}

export function getCookie(nombre: string): string {
  const prefijo = `${nombre}=`
  const partes = document.cookie ? document.cookie.split(';') : []
  for (const parte of partes) {
    const limpia = parte.trim()
    if (limpia.startsWith(prefijo)) {
      return decodeURIComponent(limpia.slice(prefijo.length))
    }
  }
  return ''
}

/** Fuerza el `Set-Cookie: csrftoken` del endpoint protegido por ensure_csrf_cookie. */
export async function ensureCsrf(): Promise<void> {
  await fetch(resolverRutaApi('/api/admin/csrf/'), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
}

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return await respuesta.json()
  } catch {
    return null
  }
}

function mensajeError(datos: unknown, status: number): string {
  if (datos && typeof datos === 'object') {
    const objeto = datos as Record<string, unknown>
    if (typeof objeto.detail === 'string') return objeto.detail
    const partes: string[] = []
    for (const [clave, valor] of Object.entries(objeto)) {
      if (Array.isArray(valor) && valor.length > 0) {
        partes.push(`${clave}: ${valor.join(' ')}`)
      } else if (typeof valor === 'string') {
        partes.push(`${clave}: ${valor}`)
      }
    }
    if (partes.length > 0) return partes.join(' · ')
  }
  return `No se pudo completar la operación (HTTP ${status}).`
}

export async function apiAdmin<T>(
  ruta: string,
  opciones: RequestInit = {},
): Promise<T> {
  const metodo = (opciones.method ?? 'GET').toUpperCase()
  const headers = new Headers(opciones.headers)
  headers.set('Accept', 'application/json')

  const esFormData = typeof FormData !== 'undefined' && opciones.body instanceof FormData
  if (!esFormData && opciones.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (!METODOS_SEGUROS.has(metodo)) {
    if (!getCookie('csrftoken')) await ensureCsrf()
    headers.set('X-CSRFToken', getCookie('csrftoken'))
  }

  let respuesta: Response
  try {
    respuesta = await fetch(resolverRutaApi(ruta), {
      ...opciones,
      method: metodo,
      headers,
      credentials: 'include',
    })
  } catch {
    throw new ApiAdminError('No se pudo conectar con el servidor.')
  }

  if (!respuesta.ok) {
    const datos = await leerJson(respuesta)
    if (
      (respuesta.status === 401 || respuesta.status === 403) &&
      !RUTAS_AUTENTICACION.has(ruta)
    ) {
      manejadorNoAutorizado?.()
    }
    throw new ApiAdminError(mensajeError(datos, respuesta.status), respuesta.status)
  }

  if (respuesta.status === 204) return undefined as T
  const datos = await leerJson(respuesta)
  if (datos === null) {
    throw new ApiAdminError('Respuesta inválida del servidor.', respuesta.status)
  }
  return datos as T
}
