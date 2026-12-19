import { formatKey, localKey } from "@/lib/dates"
import type { PlanPick, ProductPick, SoulyNote } from "@/lib/types"
import { newId } from "@/lib/utils"

/** Una cosa para guardar: lo que se entendió más lo que eligieron en su tarjeta. */
export interface Card extends Omit<SoulyNote, "n"> {
  /** Es también el id con el que se guarda: reintentar no duplica. */
  id: string
  /** No recuerdan el día, o todavía no lo saben. */
  noDay: boolean
  /** Ya dijeron que lo guarde aunque la otra persona lo vea. */
  shown: boolean
  look: "none" | "busy" | "ready" | "error"
  photos: string[]
  /** Portada elegida; vacío es sin portada y null, la primera que sirva. */
  cover: string | null
  link: string
  products: ProductPick[]
  /** Los productos elegidos, por su dirección. */
  picks: string[]
  ideas: PlanPick[]
  /** La sacaron, pero se puede traer de vuelta. */
  out: boolean
  state: "draft" | "saving" | "saved" | "failed"
}

/** El número sólo sirve para hablar con el modelo. */
const bare = (note: SoulyNote): Omit<SoulyNote, "n"> => { const { n, ...rest } = note; void n; return rest }

const blank = { noDay: false, shown: false, look: "none", photos: [], cover: null, link: "", products: [], picks: [], ideas: [], out: false, state: "draft" } as const

export const newCard = (note: SoulyNote): Card => ({ ...blank, photos: [], products: [], picks: [], ideas: [], ...bare(note), id: newId() })

/** Corrigen una tarjeta: se respeta lo elegido mientras siga siendo la misma cosa. */
export function correct(card: Card, fixed: SoulyNote): Card {
  const note = bare(fixed)
  const same = lookKey({ ...card, ...note }) === lookKey(card)
  const next = { ...card, ...note, noDay: false, out: false, state: "draft" as const }
  return same ? next : { ...next, look: "none", photos: [], cover: null, link: "", products: [], picks: [], ideas: [] }
}

/** Lo que el modelo necesita saber de una tarjeta para poder corregirla. */
export const toNote = ({ kind, when, name, from, to, time, place, rating, comment, query, owner, secret }: Card, n: number) =>
  ({ n, kind, when, name, from, to, time, place, rating, comment, query, owner, secret })

/** Qué hay que ir a buscar. Si no cambia, no se vuelve a buscar. */
export const lookKey = (c: Pick<Card, "kind" | "when" | "name" | "place" | "query">) =>
  c.kind === "plan" ? (c.when === "search" ? `ideas|${c.query || c.name}` : `fotos|${c.name}|${c.place}`) : c.query ? `tienda|${c.query}` : ""

export const day = (c: Card) => (c.from && c.from === c.to ? c.from : "")
export const coverOf = (c: Card) => c.cover ?? c.photos[0] ?? ""

const oneMonth = (c: Card) => !!c.from && c.from.slice(0, 7) === c.to.slice(0, 7)
const month = (key: string) => { const [y, m] = key.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("es-ES", { month: "long", year: "numeric" }) }
const short = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("es-ES", { weekday: "short", day: "numeric" }) }

/** Cuándo, como se lee en la tarjeta. */
export function whenText(c: Card): string {
  if (c.kind !== "plan" || c.when === "idea" || c.when === "search") return ""
  if (day(c)) return [formatKey(day(c)), c.time].filter(Boolean).join(" · ")
  if (c.noDay) return c.when === "past" ? (oneMonth(c) ? month(c.from) : "Sin día") : ""
  return c.from ? (oneMonth(c) && c.to.slice(8) > "27" && c.from.slice(8) === "01" ? month(c.from) : `Entre el ${short(c.from)} y el ${short(c.to)}`) : "Falta el día"
}

export function label(c: Card, partner?: string): string {
  if (c.kind === "buy") return "Compras"
  if (c.kind === "wish") return c.owner === "partner" && partner ? `Wishlist de ${partner}` : "Tu wishlist"
  return { past: "Ya lo hicieron", upcoming: c.noDay ? "Idea" : "Próximo plan", idea: "Idea", search: "Propuestas" }[c.when]
}

/** Cómo se guarda un plan: sólo el mes si es lo único que recuerdan, sin fecha si no recuerdan nada. */
export function planDate(c: Card): { day: string | null; approx: boolean; done: boolean } {
  const done = c.when === "past"
  if (c.when === "idea") return { day: null, approx: false, done }
  if (day(c)) return { day: day(c), approx: false, done }
  return done && oneMonth(c) ? { day: `${c.from.slice(0, 7)}-01`, approx: true, done } : { day: null, approx: false, done }
}

export type Doubt = { card: Card; text: string } & (
  | { kind: "ask"; options: string[] }
  | { kind: "secret" }
  | { kind: "rating" }
  /** `days`: pocos días posibles, van como botones. Si no, se elige en un calendario. */
  | { kind: "day"; days: { key: string; label: string }[]; min?: string; max?: string })

/** La próxima duda de una tarjeta. Las de fechas y notas las pregunta la app, no el modelo: así no inventa. */
export function doubtOf(c: Card, partner = "tu pareja"): Doubt | null {
  if (c.out || c.state === "saved" || c.state === "saving") return null
  if (c.secret && !c.shown) return { card: c, kind: "secret", text: `${partner} ve las listas y lo va a encontrar. ¿Anoto igual “${c.name}”?` }
  if (c.question) return { card: c, kind: "ask", text: c.question, options: c.options }
  if (c.kind !== "plan") return null
  if ((c.when === "past" || c.when === "upcoming") && !day(c) && !c.noDay) {
    const days: { key: string; label: string }[] = []
    if (c.from) for (let t = Date.parse(`${c.from}T12:00:00Z`); t <= Date.parse(`${c.to}T12:00:00Z`) && days.length < 8; t += 864e5) { const key = new Date(t).toISOString().slice(0, 10); days.push({ key, label: short(key) }) }
    const past = c.when === "past", today = localKey(new Date())
    return {
      card: c, kind: "day", days: days.length < 8 ? days : [], min: c.from || (past ? undefined : today), max: c.to || (past ? today : undefined),
      text: `¿Qué día${c.from && oneMonth(c) && days.length > 7 ? ` de ${month(c.from).split(" ")[0]}` : ""} ${past ? "fue" : "es"} “${c.name}”?`,
    }
  }
  // Un comentario va siempre con una nota: mejor preguntar que perderlo.
  if (c.when === "past" && c.comment && !c.rating) return { card: c, kind: "rating", text: `¿Cuántos corazones le ponés a “${c.name}”?` }
  return null
}

/** Se puede guardar ya. Las que tienen una duda esperan. */
export const isReady = (c: Card) => !c.out && (c.state === "draft" || c.state === "failed") && !!c.name.trim() && !doubtOf(c) && !(c.kind === "plan" && c.when === "search")

const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : "")
/** "3 planes, 1 deseo y 2 compras". */
export function tally(cards: Card[]): string {
  const of = (k: Card["kind"]) => cards.filter((c) => c.kind === k).length
  return new Intl.ListFormat("es").format([count(of("plan"), "plan", "planes"), count(of("wish"), "deseo", "deseos"), count(of("buy"), "compra", "compras")].filter(Boolean))
}
