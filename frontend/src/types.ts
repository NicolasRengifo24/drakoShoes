/** Contratos públicos de la API DRF (backend/catalog/serializers.py). */

/** Estilos del catálogo público; las marcas quedan como dato interno. */
export const ESTILOS = ['CASUAL', 'DEPORTIVO'] as const
export type EstiloProducto = (typeof ESTILOS)[number]
export const ETIQUETA_ESTILO: Record<EstiloProducto, string> = {
  CASUAL: 'Casual',
  DEPORTIVO: 'Deportivo',
}

export interface TipoProducto {
  id: number
  nombre: string
  slug: string
}

export interface Imagen {
  id?: number
  url: string
  texto_alternativo: string
  orden: number
  es_principal: boolean
}

export interface Talla {
  id: number
  talla: string
}

/** Combinación ligera del listado; el nombre es una etiqueta libre validada. */
export interface CombinacionColor {
  id: number
  nombre: string
  es_principal: boolean
}

/** En detalle, cada combinación trae sus imágenes (Hito A). */
export interface CombinacionColorDetalle extends CombinacionColor {
  imagenes: Imagen[]
}

/** `precio_cop` llega como string decimal desde DRF; se admite número también. */
export interface ProductoList {
  id: number
  slug: string
  nombre: string
  genero: string
  estilo: EstiloProducto
  precio_cop: string | number
  imagen_principal: string | null
  /** Alias derivado de la combinación principal para el catálogo actual. */
  color_nombre: string
  /** Compatibilidad de lectura con vistas heredadas; la API ya no lo emite. */
  color_secundario?: string
  combinaciones: CombinacionColor[]
  /** Solo variantes activas; el listado la expone para alimentar el filtro. */
  tallas: Talla[]
}

export interface ProductoDetalle extends ProductoList {
  descripcion: string
  escala_talla: string
  tipo_producto: TipoProducto | null
  imagenes: Imagen[]
  combinaciones: CombinacionColorDetalle[]
  tallas: Talla[]
}

/** PageNumberPagination de DRF: `next`/`previous` son URL absolutas o null. */
export interface RespuestaPaginada<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export type RangoPrecio = '' | 'hasta-100000' | '100000-150000' | '150000-mas'
export type OrdenPrecio = 'relevancia' | 'asc' | 'desc'

export interface FiltrosCatalogo {
  genero: string
  talla: string
  precio: RangoPrecio
  color: string
  estilo: EstiloProducto | ''
}
