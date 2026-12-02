import { useEffect, useState } from 'react'
import { esAbort, listarProductos } from '../api'
import type { ProductoList } from '../types'

/** Toma hasta tres productos reales; si falla o no hay datos, devuelve []. */
export function useDestacados(): ProductoList[] {
  const [productos, setProductos] = useState<ProductoList[]>([])

  useEffect(() => {
    const controller = new AbortController()

    listarProductos('', controller.signal)
      .then((pagina) => setProductos(pagina.results.slice(0, 3)))
      .catch((causa: unknown) => {
        if (!esAbort(causa)) setProductos([])
      })

    return () => controller.abort()
  }, [])

  return productos
}
