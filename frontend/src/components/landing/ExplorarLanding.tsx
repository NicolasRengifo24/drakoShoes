import type { ReactNode } from 'react'

/** Encabezado de exploración (no fijo: la única barra sticky es el header). */
export function ExplorarLanding({ children }: { children: ReactNode }) {
  return (
    <section className="explorar" aria-labelledby="explorar-titulo">
      <div className="explorar__sticky">
        <h2 id="explorar-titulo" className="explorar__titulo">
          Explora Drako
        </h2>
      </div>
      <div className="explorar__bloques">{children}</div>
    </section>
  )
}
