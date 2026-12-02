export function Loading() {
  return (
    <div className="estado estado--carga" role="status" aria-live="polite">
      <p className="estado__titulo">Cargando productos…</p>
      <div className="skeleton-grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, indice) => (
          <div className="skeleton-card" key={indice}>
            <div className="skeleton-card__media" />
            <div className="skeleton-card__linea" />
            <div className="skeleton-card__linea skeleton-card__linea--corta" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function Empty() {
  return (
    <section className="estado" aria-live="polite">
      <h2 className="estado__titulo">Todavía no hay productos publicados</h2>
      <p className="estado__texto">
        Estamos preparando el catálogo. Vuelve pronto para ver las novedades.
      </p>
    </section>
  )
}

export function NoResults({ onLimpiar }: { onLimpiar: () => void }) {
  return (
    <section className="estado" aria-live="polite">
      <h2 className="estado__titulo">No encontramos zapatillas con esos filtros</h2>
      <p className="estado__texto">Prueba con otras tallas, género o rango de precio.</p>
      <button type="button" className="boton boton--secundario" onClick={onLimpiar}>
        Limpiar filtros
      </button>
    </section>
  )
}

export function ErrorState({
  mensaje,
  onReintentar,
  titulo = 'No pudimos cargar el catálogo',
}: {
  mensaje: string
  onReintentar: () => void
  titulo?: string
}) {
  return (
    <section className="estado estado--error" role="alert">
      <h2 className="estado__titulo">{titulo}</h2>
      <p className="estado__texto">{mensaje}</p>
      <button type="button" className="boton boton--primario" onClick={onReintentar}>
        Reintentar
      </button>
    </section>
  )
}
