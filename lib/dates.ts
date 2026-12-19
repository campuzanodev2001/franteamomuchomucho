import { Timestamp } from "firebase/firestore"
import type { Activity } from "@/lib/types"

/**
 * Un día se guarda como medianoche UTC y la hora aparte, en `time`. Por eso el
 * día se lee siempre en UTC: leerlo en hora local lo corre un día en América.
 */
export const dayKey = (ts: Timestamp) => ts.toDate().toISOString().slice(0, 10)
export const keyToTimestamp = (key: string) => Timestamp.fromDate(new Date(`${key}T00:00:00Z`))

export const localKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

export function keyToLocalDate(key: string, time?: string): Date {
  const [y, m, d] = key.split("-").map(Number)
  const [h, min] = (time || "0:0").split(":").map(Number)
  return new Date(y, m - 1, d, h, min)
}

export function keyHasPassed(key: string, time?: string, now = new Date()): boolean {
  if (time) return keyToLocalDate(key, time) < now
  return key < localKey(now)
}

/** Día del plan. Los ya hechos sin fecha usan el momento en que se marcaron. */
export function planKey(a: Activity): string | null {
  if (a.date) return dayKey(a.date)
  return a.status === "done" && a.completedAt ? localKey(a.completedAt.toDate()) : null
}

const formatMonth = (key: string) => keyToLocalDate(key).toLocaleDateString("es-ES", { month: "long", year: "numeric" })

/** El día del plan para mostrar; si no lo recuerdan, sólo el mes. */
export function planDay(a: Activity): string | null {
  const key = planKey(a)
  return key && (a.approx ? formatMonth(key) : formatKey(key))
}

export const planMoment = (a: Activity) => (a.date ? keyToLocalDate(dayKey(a.date), a.time) : null)
export const planHasPassed = (a: Activity) => !!a.date && keyHasPassed(dayKey(a.date), a.time)

export function formatKey(key: string): string {
  return keyToLocalDate(key).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
}

export function daysSince(key: string, now = new Date()): number {
  const [y, m, d] = key.split("-").map(Number)
  return Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / 864e5)
}
