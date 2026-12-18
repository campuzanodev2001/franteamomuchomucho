"use client"

import { useEffect, useState } from "react"

/** Con hora: días, horas y minutos. Sin hora, sólo días: lo demás sería inventado. */
export function Countdown({ to, exact }: { to: Date; exact: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const left = Math.max(0, to.getTime() - now)
  if (!exact) {
    const days = Math.ceil(left / 864e5)
    return <p className="text-lg font-bold">{days === 0 ? "¡Es hoy!" : days === 1 ? "Mañana" : `Faltan ${days} días`}</p>
  }
  if (!left) return <p className="text-lg font-bold">¡Es ahora!</p>
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1000) % 60
  const parts: [number, string][] = d ? [[d, "d"], [h, "h"], [m, "m"]] : [[h, "h"], [m, "m"], [s, "s"]]
  return (
    <p className="flex gap-3 text-2xl font-bold tabular-nums" role="timer">
      {parts.map(([n, unit]) => <span key={unit}>{n}<span className="ml-0.5 text-base font-medium text-mute">{unit}</span></span>)}
    </p>
  )
}
