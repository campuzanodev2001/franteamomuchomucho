import { dayKey } from "@/lib/dates"
import type { Activity, ActivityLocation } from "@/lib/types"

export function generateInviteCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  return Array.from(crypto.getRandomValues(new Uint8Array(6)))
    .map((n) => chars[n % chars.length])
    .join("")
}

/** Apple Maps abre la app en iPhone y la web en el resto. Alcanza con la dirección. */
export function getMapsUrl({ address, lat, lng }: ActivityLocation): string {
  const ll = lat !== undefined && lng !== undefined ? `&ll=${lat},${lng}` : ""
  return `https://maps.apple.com/?q=${encodeURIComponent(address)}${ll}`
}

export function getStaticMapUrl({ address, lat, lng }: ActivityLocation): string | null {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  if (!key) return null
  const at = encodeURIComponent(lat !== undefined && lng !== undefined ? `${lat},${lng}` : address)
  return `https://maps.googleapis.com/maps/api/staticmap?center=${at}&zoom=15&size=600x260&scale=2&markers=color:0x5B2BE0%7C${at}&key=${key}`
}

export function getCalendarUrl(a: Activity): string | null {
  if (!a.date) return null
  const q = new URLSearchParams({ id: a.id, name: a.name, date: dayKey(a.date) })
  if (a.time) q.set("time", a.time)
  if (a.location?.address) q.set("place", a.location.address)
  return `/api/calendar?${q}`
}

const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" })
const eurosRound = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
export const formatPrice = (n: number) => (Number.isInteger(n) ? eurosRound : euros).format(n)

export const formatScore = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 1 })

/** `crypto.randomUUID` no existe al entrar por http desde otro dispositivo. */
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, "0")).join("")
