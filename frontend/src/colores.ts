/**
 * Paleta canónica de colores de producto. El hex se usa SOLO para dibujar
 * muestras; nunca se envía a la API ni se guarda (la API guarda el nombre).
 */
export const COLORES = [
  { nombre: 'Negro', hex: '#000000' },
  { nombre: 'Morado', hex: '#4B1C5C' },
  { nombre: 'Canela', hex: '#C5936E' },
  { nombre: 'Beige', hex: '#EBD7B7' },
  { nombre: 'Blanco', hex: '#FFFFFF' },
  { nombre: 'Rosa', hex: '#E97897' },
  { nombre: 'Teal', hex: '#3E696D' },
] as const

export type NombreColor = (typeof COLORES)[number]['nombre']

export function hexColor(nombre: string): string | undefined {
  return COLORES.find((color) => color.nombre === nombre)?.hex
}
