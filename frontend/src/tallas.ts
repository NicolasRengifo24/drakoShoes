/** Escalas de talla compartidas por filtros públicos y panel admin. */

export const TALLAS_CO = Array.from({ length: 10 }, (_, indice) =>
  String(36 + indice),
) // 36–45
/** Solo para el alta integrada. Los filtros públicos siguen usando CO + US. */
export const TALLAS_ALTA = TALLAS_CO
export const TALLAS_US = Array.from({ length: 7 }, (_, indice) =>
  String(6 + indice),
) // 6–12
export const OTRA_TALLA = 'OTRA'

export function tallasPorEscala(escala: string): string[] {
  return escala === 'US' ? [...TALLAS_US] : [...TALLAS_CO]
}

export function esTallaCatalogo(talla: string): boolean {
  return TALLAS_CO.includes(talla) || TALLAS_US.includes(talla)
}
