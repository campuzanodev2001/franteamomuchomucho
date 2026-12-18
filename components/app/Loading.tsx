"use client"

import { useEffect, useState } from "react"
import { Mark } from "./Logo"

/** Nunca deja a nadie esperando sin salida: a los 8 segundos ofrece reintentar. */
export function Loading({ error = false }: { error?: boolean }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(id)
  }, [])
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-6 p-8 text-center" aria-label="Cargando">
      <Mark size={84} loop={!error} />
      {(error || slow) && (
        <div role="alert">
          <p className="text-lg font-bold">{error ? "No se pudieron cargar sus datos" : "Está tardando más de lo normal"}</p>
          <button onClick={() => window.location.reload()} className="mt-4 min-h-12 rounded-full bg-brand px-6 font-semibold text-white">Reintentar</button>
        </div>
      )}
    </main>
  )
}
