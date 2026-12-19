"use client"

import { useEffect, useRef, useState } from "react"
import { localKey } from "@/lib/dates"
import { auth } from "@/lib/firebase"
import { createPlan, deleteActivity } from "@/lib/firestore/activities"
import { deleteItem, saveItem } from "@/lib/firestore/lists"
import { setReview } from "@/lib/firestore/reviews"
import { goodPhotos } from "@/lib/hooks/useGoodPhotos"
import type { Person } from "@/lib/hooks/useCoupleData"
import type { NotificationEvent } from "@/lib/notifications"
import { correct, coverOf, isReady, lookKey, newCard, planDate, tally, toNote, type Card, type Doubt } from "@/lib/soulyCards"
import type { About, PlanPick, ProductPick, SoulyReply, Suggestion } from "@/lib/types"
import { saveCover } from "./CoverForm"
import type { View } from "./Plans"
import type { MicProblem } from "./useRecorder"

export interface Turn { id: number; who: "me" | "souly"; text: string; /** Lo que se guardó en este turno. */ saved?: Card[] }
export type Phase = "idle" | "hearing" | "reading" | "saving"
type Failure = { text: string; retry: boolean }

const post = async <T,>(url: string, body: FormData | object, signal?: AbortSignal): Promise<T> => {
  const form = body instanceof FormData
  const token = form ? await auth.currentUser?.getIdToken() : ""
  const res = await fetch(url, {
    method: "POST", signal, body: form ? body : JSON.stringify(body),
    headers: { ...(form ? {} : { "Content-Type": "application/json" }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (!res.ok) throw Object.assign(new Error(), { status: res.status })
  return res.json()
}

/** Lo que no responde en este tiempo se puede reintentar: se guarda siempre con el mismo id. */
const within = <T,>(job: Promise<T>, ms = 12_000) => Promise.race([job, new Promise<never>((_, no) => setTimeout(() => no(new Error("tarda")), ms))])

const MIC: Record<MicProblem, string> = {
  denied: "No tengo permiso para usar el micrófono. Podés dárselo en los ajustes del iPhone, o escribirme acá abajo.",
  missing: "Acá no puedo usar el micrófono. Escribime, o dictá con el micrófono del teclado.",
  silent: "No te escuché. Probá de nuevo, más cerca del teléfono.",
}
const KEY = "souly"

/** Un borrador que no se guardó sobrevive a cerrar la app. */
function restore(uid: string): { turns: Turn[]; cards: Card[] } {
  try {
    const saved = JSON.parse(localStorage.getItem(`${KEY}-${uid}`) ?? "null")
    if (saved?.cards?.length) return { turns: saved.turns, cards: saved.cards.map((c: Card) => ({ ...c, look: c.look === "busy" ? "none" : c.look, state: c.state === "saving" ? "failed" : c.state })) }
  } catch { /* Un borrador roto se descarta. */ }
  return { turns: [], cards: [] }
}

/** La conversación vive acá y no en la hoja: se puede cerrar mientras piensa y volver. */
export function useSouly({ coupleId, me, partner, about, names, notify }: {
  coupleId: string | null; me: Person | null; partner: Person | null; about?: Partial<About>
  /** Cómo se llaman los planes que ya tienen. */
  names: string[]
  notify: (e: NotificationEvent, p?: { id?: string; name: string }) => void
}) {
  const uid = me?.uid
  const [turns, setTurns] = useState<Turn[]>([])
  const [cards, setCards] = useState<Card[]>([])
  const [phase, setPhase] = useState<Phase>("idle")
  const [failure, setFailure] = useState<Failure | null>(null)
  const latest = useRef(cards)
  const running = useRef<AbortController | null>(null)
  const again = useRef<(() => void) | null>(null)
  const looking = useRef(new Map<string, string>())
  const loaded = useRef<string | null>(null)
  /** Planes guardados antes de que apareciera su foto. */
  const bare = useRef(new Set<string>())

  /** Todo cambio pasa por acá: lo que termina tarde trabaja sobre lo último, no sobre lo que vio al empezar. */
  const change = (f: (now: Card[]) => Card[]) => setCards((latest.current = f(latest.current)))
  const patch = (id: string, p: Partial<Card>) => change((all) => all.map((c) => (c.id === id ? { ...c, ...p } : c)))
  const say = (who: Turn["who"], text: string, saved?: Card[]) => setTurns((t) => [...t, { id: (t.at(-1)?.id ?? 0) + 1, who, text, saved }])

  useEffect(() => {
    if (!uid || loaded.current === uid) return
    loaded.current = uid
    const draft = restore(uid)
    latest.current = draft.cards
    // Lo guardado en el teléfono sólo se puede leer acá, cuando ya se sabe quién es.
    setCards(draft.cards)
    setTurns(draft.turns)
  }, [uid])
  useEffect(() => {
    if (!uid || loaded.current !== uid) return
    const open = cards.filter((c) => c.state !== "saved" && !c.out)
    try {
      if (open.length) localStorage.setItem(`${KEY}-${uid}`, JSON.stringify({ turns: turns.slice(-12).map((t) => ({ ...t, saved: undefined })), cards: open }))
      else localStorage.removeItem(`${KEY}-${uid}`)
    } catch { /* Sin lugar en el teléfono: se pierde sólo el borrador. */ }
  }, [uid, cards, turns])

  // Cada tarjeta busca lo suyo, de a tres a la vez: la IA gratis acepta pocos pedidos por minuto.
  useEffect(() => {
    for (const c of cards) {
      const key = lookKey(c)
      if (!key || c.out || c.state !== "draft" || c.look !== "none" || looking.current.has(c.id) || looking.current.size >= 3) continue
      looking.current.set(c.id, key)
      patch(c.id, { look: "busy" })
      void look(c).then((found) => ({ look: "ready" as const, ...found }), () => ({ look: "error" as const })).then((found) => {
        looking.current.delete(c.id)
        // Se guardó mientras la foto todavía se buscaba: se le pone ahora.
        const late = "photos" in found && found.photos?.[0]
        if (late && coupleId && bare.current.delete(c.id)) void saveCover(coupleId, c.id, late, true).catch(() => {})
        change((all) => all.map((x) => (x.id !== c.id ? x : lookKey(x) === key ? { ...x, ...found } : { ...x, look: "none" })))
      })
    }
    // `look` y `patch` sólo usan refs y datos de esta misma vuelta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards])

  async function look(c: Card): Promise<Partial<Card>> {
    const today = localKey(new Date())
    if (c.kind !== "plan") {
      const found = await post<Suggestion<ProductPick>>("/api/suggest", { kind: "product", turns: [c.query], about: c.owner === "me" && c.kind === "wish" ? about : {}, today, quick: true })
      return { products: "items" in found ? found.items : [] }
    }
    if (c.when === "search") {
      // El segundo turno le avisa que ya no puede preguntar.
      const found = await post<Suggestion<PlanPick>>("/api/suggest", { kind: "plan", turns: [c.query || c.name, "Elegí vos lo que falte"], about, today, day: c.from === c.to ? c.from : "" })
      const ideas = "items" in found ? found.items : "draft" in found ? [{ ...found.draft, why: "" }] : []
      return { ideas: await Promise.all(ideas.map(async (i) => ({ ...i, images: (await goodPhotos(i.images.slice(0, 4))) }))) }
    }
    const res = await fetch(`/api/photos?${new URLSearchParams({ q: c.name, place: c.place })}`)
    if (!res.ok) throw new Error()
    return { photos: await goodPhotos(((await res.json()) as { images: string[] }).images.slice(0, 10)) }
  }

  async function ask(said: { text: string } | { audio: Blob }, section: View, doubt: Doubt | null) {
    running.current?.abort()
    const controller = (running.current = new AbortController())
    again.current = () => void ask(said, section, doubt)
    setFailure(null)
    setPhase("text" in said ? "reading" : "hearing")
    const open = latest.current.filter((c) => !c.out && c.state !== "saved")
    const form = new FormData()
    form.set("ask", JSON.stringify({
      today: localKey(new Date()), section, partner: partner?.name, names: names.slice(0, 40), text: "text" in said ? said.text : undefined,
      cards: open.map((c, i) => toNote(c, i + 1)), asked: doubt ? { n: open.findIndex((c) => c.id === doubt.card.id) + 1, text: doubt.text } : undefined,
    }))
    if ("audio" in said) form.set("audio", said.audio, "voz")
    try {
      const reply = await post<SoulyReply>("/api/souly", form, controller.signal)
      if (controller.signal.aborted) return
      if ("audio" in said && reply.heard) say("me", reply.heard)
      const added = reply.notes.filter((x) => !x.n).map(newCard)
      const fixed = new Map(reply.notes.flatMap((x) => { const c = open[x.n - 1]; return c ? [[c.id, x] as const] : [] }))
      const gone = new Set(reply.remove.map((n) => open[n - 1]?.id))
      change((all) => [...all.filter((c) => c.state !== "saved" && !c.out).map((c) => { const x = fixed.get(c.id); return gone.has(c.id) ? { ...c, out: true } : x ? correct(c, x) : c }), ...added])
      say("souly", answer(reply, added, fixed.size, gone.size, !!doubt))
    } catch (e) {
      if (controller.signal.aborted) return
      const status = (e as { status?: number }).status
      setFailure(status === 429 ? { text: "Hicimos muchos pedidos seguidos. Probá en un rato.", retry: true }
        : status === 401 ? { text: "Tu sesión se venció. Cerrá la app y volvé a entrar.", retry: false }
        : { text: navigator.onLine === false ? "No hay conexión. Lo que dijiste no se perdió." : "No pude entenderlo ahora. Lo que dijiste no se perdió.", retry: true })
    }
    setPhase("idle")
  }

  function cancel() {
    running.current?.abort()
    setPhase("idle")
  }

  async function save() {
    if (!coupleId || !me) return
    const batch = latest.current.filter((c) => isReady(c))
    if (!batch.length) return
    setPhase("saving")
    setFailure(null)
    change((all) => all.map((c) => (batch.includes(c) ? { ...c, state: "saving" } : c)))
    const results = await Promise.all(batch.map(async (c) => {
      try { await within(store(c, coupleId, me, partner)); if (c.kind === "plan" && c.look === "busy" && c.cover === null) bare.current.add(c.id); patch(c.id, { state: "saved" }); return c }
      catch { patch(c.id, { state: "failed" }); return null }
    }))
    const saved = results.filter((c): c is Card => !!c)
    if (saved.length) {
      say("souly", `Guardé ${tally(saved)}.`, saved)
      const plans = saved.filter((c) => c.kind === "plan")
      if (plans.length === 1) notify("activity_created", { id: plans[0].id, name: plans[0].name })
      if (plans.length > 1) notify("activities_created", { name: tally(plans) })
    }
    if (saved.length < batch.length) setFailure({ text: `${batch.length - saved.length === 1 ? "Una no se guardó" : `${batch.length - saved.length} no se guardaron`}. Tocá Guardar para probar de nuevo.`, retry: false })
    setPhase("idle")
  }

  async function undo(turn: Turn) {
    if (!coupleId || !turn.saved) return
    const list = turn.saved
    const ok = await within(Promise.all(list.map((c) => (c.kind === "plan" ? deleteActivity(coupleId, c.id) : deleteItem(coupleId, c.kind === "wish" ? "wishlist" : "shopping", c.id))))).then(() => true, () => false)
    if (!ok) return setFailure({ text: "No pude deshacerlo. Probá de nuevo.", retry: false })
    setTurns((t) => t.map((x) => (x.id === turn.id ? { ...x, saved: undefined, text: "Listo, no quedó nada guardado." } : x)))
    const ids = new Set(list.map((c) => c.id))
    ids.forEach((id) => bare.current.delete(id))
    change((all) => [...all.filter((c) => !ids.has(c.id)), ...list.map((c) => ({ ...(all.find((x) => x.id === c.id) ?? c), state: "draft" as const }))])
  }

  function restart() {
    running.current?.abort()
    setPhase("idle")
    setFailure(null)
    setTurns([])
    change(() => [])
  }

  return {
    turns, cards, phase, failure, patch, save, undo, cancel, restart,
    /** Lo que espera en las tarjetas, para avisarlo en la esfera. */
    waiting: cards.filter((c) => !c.out && c.state !== "saved").length,
    tell: (text: string, section: View, doubt: Doubt | null) => { say("me", text); void ask({ text }, section, doubt) },
    hear: (audio: Blob, section: View, doubt: Doubt | null) => void ask({ audio }, section, doubt),
    micProblem: (p: MicProblem) => setFailure({ text: MIC[p], retry: false }),
    retry: () => again.current?.(),
    calm: () => setFailure(null),
  }
}
export type Souly = ReturnType<typeof useSouly>

/** Lo que contesta lo escribe la app, nunca el modelo. */
function answer(r: SoulyReply, added: Card[], fixed: number, gone: number, replying: boolean): string {
  if (r.scope === "off") return "De eso no sé nada: sólo anoto planes, deseos y compras."
  if (r.scope === "edit") return "Lo que ya está guardado se cambia desde su tarjeta. Yo sólo anoto cosas nuevas."
  if (r.scope === "unclear") return "No llegué a entender qué anotar. ¿Me lo contás de otra forma?"
  if (replying && !added.length && !gone && !r.ignored) return "Anotado."
  const did = [added.length && `separé ${tally(added)}`, fixed && "corregí lo que me dijiste", gone && "saqué lo que pediste"].filter(Boolean)
  const text = new Intl.ListFormat("es").format(did as string[])
  return `${text[0].toUpperCase()}${text.slice(1)}.${r.ignored ? " El resto no es algo que pueda anotar." : ""}`
}

async function store(c: Card, coupleId: string, me: Person, partner: Person | null): Promise<void> {
  const name = c.name.trim()
  if (c.kind !== "plan") {
    const links = c.products.filter((p) => c.picks.includes(p.url)).map((p) => ({ url: p.url, store: p.store, price: p.price, image: p.image, title: p.name }))
    return saveItem(coupleId, c.kind === "wish" ? "wishlist" : "shopping", {
      id: c.id, name, links, price: null, photo: null, addedBy: c.kind === "wish" && c.owner === "partner" && partner ? partner.uid : me.uid, createdAt: Date.now(), boughtBy: null,
    })
  }
  const when = planDate(c)
  await createPlan(coupleId, me.uid, { name, importance: "medium", ...when, time: when.day && !when.approx ? c.time : "", location: c.place.trim() ? { address: c.place.trim() } : null, link: c.link || null }, c.id)
  if (c.when === "past" && c.rating) await setReview(coupleId, c.id, me.uid, { rating: c.rating, comment: c.comment.trim() }, me.name, me.photo || undefined)
  if (coverOf(c)) await saveCover(coupleId, c.id, coverOf(c), true)
}
