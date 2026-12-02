import { hrefWhatsappGeneral } from '../whatsapp'

export function WhatsappCta({
  nombre,
  color,
  talla,
}: {
  nombre: string
  color: string
  talla?: string
}) {
  const conColor = color ? ` en color ${color}` : ''
  const mensaje = talla
    ? `Hola, quiero consultar disponibilidad de ${nombre}${conColor}, talla ${talla}. ¿Está disponible?`
    : `Hola, quiero consultar disponibilidad de ${nombre}${conColor}. ¿Qué tallas tienen disponibles?`
  const href = `${hrefWhatsappGeneral}?text=${encodeURIComponent(mensaje)}`

  return (
    <div className="whatsapp-cta">
      <a
        className="boton boton--primario whatsapp-cta__enlace"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        Consultar disponibilidad por WhatsApp
      </a>
      <p className="whatsapp-cta__ayuda">
        Se abrirá WhatsApp con el mensaje listo
        {talla ? ` para la talla ${talla}` : ' para consultar la disponibilidad general'}.
      </p>
    </div>
  )
}
