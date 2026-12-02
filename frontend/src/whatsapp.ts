// No es un secreto: número configurable y valor por defecto acordado con el negocio.
const numeroPorDefecto = '573232826765'
const numeroWhatsapp =
  (import.meta.env.VITE_WHATSAPP_NUMBER || numeroPorDefecto).replace(/\D/g, '') ||
  numeroPorDefecto

/** Enlace general (sin mensaje previo) para los CTA de header y footer. */
export const hrefWhatsappGeneral = `https://wa.me/${numeroWhatsapp}`
