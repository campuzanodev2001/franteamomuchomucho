"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ArrowUp, RotateCcw, X } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { formatKey, localKey } from "@/lib/dates"
import { useGoodPhotos } from "@/lib/hooks/useGoodPhotos"
import type { About, ListName, PlanDraft, PlanPick, ProductPick, Suggestion } from "@/lib/types"
import { formatPrice } from "@/lib/utils"
import { Mark } from "./Logo"
import { Photo, Shape, spring } from "./shapes"
import { Chosen } from "./Sheet"

/** El botón crece y se vuelve la conversación: busca, pregunta si le falta algo y muestra opciones. */
export function Assistant<T>({ kind, request, about, day = "", past = false, label, busy, layout, onDraft, onRestart, children }: {
  kind: ListName | "plan"; request: string; about?: Partial<About>; day?: string; past?: boolean; label: string; busy: string; layout: string
  /** Contaron un plan en vez de pedir ideas: se completa el formulario. */
  onDraft?: (draft: PlanDraft) => void; onRestart?: () => void
  children: (pick: T, asked: string, name: string) => ReactNode
}) {
  const [turns, setTurns] = useState<string[]>([])
  const [reply, setReply] = useState<Suggestion<T> | null>(null)
  const [state, setState] = useState<"idle" | "busy" | "error">("idle")
  const [draft, setDraft] = useState("")
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])

  async function ask(next: string[]) {
    running.current?.abort()
    const controller = (running.current = new AbortController())
    setTurns(next)
    setDraft("")
    setState("busy")
    try {
      const res = await fetch("/api/suggest", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ kind, turns: next, about, day, past, today: localKey(new Date()) }),
      })
      if (!res.ok) throw new Error()
      const answer: Suggestion<T> = await res.json()
      if (controller.signal.aborted) return
      setReply(answer)
      setState("idle")
      if ("draft" in answer) onDraft?.(answer.draft)
    } catch {
      if (!controller.signal.aborted) setState("error")
    }
  }

  /** Vuelve a lo que había antes de este pedido; si era el primero, al botón. */
  function cancel() {
    running.current?.abort()
    setTurns(reply ? turns.slice(0, -1) : [])
    setState("idle")
  }
  function restart() {
    running.current?.abort()
    setTurns([])
    setReply(null)
    setDraft("")
    setState("idle")
    onRestart?.()
  }

  const wish = request.trim()
  const start = () => ask([wish || "Sorprendenos con algo para hacer de a dos"])
  const open = turns.length > 0
  const ready = state === "idle" && reply
  const send = () => draft.trim() && ask([...turns, draft.trim()])

  return (
    <motion.section layout transition={spring} style={{ borderRadius: 28 }} aria-label="Asistente" className={open ? "overflow-hidden bg-tint p-4" : "bg-tint text-brand"}>
      {!open ? (
        <motion.button layout="position" type="button" onClick={start} disabled={!wish && kind !== "plan"}
          className="flex min-h-14 w-full items-center justify-center gap-2.5 font-semibold disabled:opacity-50">
          <Mark size={22} /> {label}
        </motion.button>
      ) : (
        <motion.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-live="polite">
          {state === "busy" && (
            <div className="flex items-center gap-3 py-1 pl-1">
              <Mark size={30} loop /><p className="min-w-0 flex-1 font-semibold text-brand">{busy}…</p>
              <button type="button" onClick={cancel} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 font-semibold"><X size={18} aria-hidden="true" /> Cancelar</button>
            </div>
          )}
          {state === "error" && (
            <div className="text-center">
              <p className="font-semibold">El asistente no respondió.</p>
              <button type="button" onClick={() => ask(turns)} className="min-h-11 px-4 font-semibold text-brand">Probar de nuevo</button>
            </div>
          )}
          {ready && "question" in reply && (
            <>
              <p className="text-lg font-bold text-balance">{reply.question}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {reply.options.map((o) => <button key={o} type="button" onClick={() => ask([...turns, o])} className="min-h-11 rounded-full bg-white px-4 text-left font-semibold">{o}</button>)}
              </div>
            </>
          )}
          {ready && "draft" in reply && <Noted draft={reply.draft} />}
          {ready && "items" in reply && (reply.items.length
            ? <div className={layout}><AnimatePresence>{reply.items.map((i) => children(i, turns[0], reply.name))}</AnimatePresence></div>
            : <p className="py-2 text-center font-semibold">No encontré nada que cumpla. Probá pidiéndolo de otra forma.</p>)}
          {ready && "items" in reply && reply.offline && reply.items.length > 0 && (
            <p className="mt-3 text-sm text-pretty text-mute">Esta vez no pude buscar en internet. Confirmá que siga abierto y los horarios.</p>
          )}
          {ready && (
            <div className="relative mt-4">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} enterKeyHint="send"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); send() } }}
                aria-label={"question" in reply ? "Tu respuesta" : "draft" in reply ? "Corregir" : "Ajustar la búsqueda"}
                placeholder={"question" in reply ? "Otra respuesta" : "draft" in reply ? (reply.draft.when === "past" ? "Corregir: fue el sábado…" : "Corregir: es el sábado…") : kind === "plan" ? "Más barato, al aire libre…" : "Más barato, en negro…"}
                className="h-12 w-full rounded-full bg-white pr-14 pl-5 placeholder:text-mute" />
              <button type="button" onClick={send} disabled={!draft.trim()} aria-label="Enviar" className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-full bg-brand text-white disabled:opacity-35"><ArrowUp size={20} /></button>
            </div>
          )}
          {state !== "busy" && <button type="button" onClick={restart} className="mx-auto mt-1 -mb-2 flex min-h-11 items-center gap-2 px-4 font-semibold text-brand"><RotateCcw size={16} aria-hidden="true" /> Empezar de nuevo</button>}
        </motion.div>
      )}
    </motion.section>
  )
}

const NOTED = { past: "Lo anoto como algo que ya hicieron", upcoming: "Lo anoto como próximo plan", idea: "Lo anoto como idea" }

/** Lo que entendió, para confirmarlo de un vistazo antes de guardar. */
function Noted({ draft }: { draft: PlanDraft }) {
  const missing = !draft.date && draft.when !== "idea"
  return (
    <div className="flex gap-3">
      <Shape lived={draft.when === "past"} size={30} />
      <div className="min-w-0 flex-1">
        <p className="text-lg leading-snug font-bold text-balance">{NOTED[draft.when]}</p>
        <p className="mt-1 break-words">{[draft.name, draft.date && formatKey(draft.date), draft.time, draft.place].filter(Boolean).join(" · ")}</p>
        <p className="mt-1 text-sm text-mute">{missing ? (draft.when === "past" ? "Falta el día: elegilo acá abajo." : "Falta la fecha: elegila acá abajo.") : "Revisalo acá abajo y tocá Guardar."}</p>
      </div>
    </div>
  )
}

export function ProductCard({ pick, chosen, onToggle }: { pick: ProductPick; chosen: boolean; onToggle: () => void }) {
  return (
    <motion.button type="button" aria-pressed={chosen} onClick={onToggle} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="block min-w-0 text-left">
      <span className="relative block"><Photo url={pick.image} radius={22} className="bg-white! object-contain!" /><Chosen on={chosen} /></span>
      <span className="mt-2 block font-bold">{formatPrice(pick.price)} <span className="text-sm font-medium text-mute">{pick.store}</span></span>
      <span className="line-clamp-2 text-[15px] leading-snug">{pick.name}</span>
    </motion.button>
  )
}

export function PlanCard({ pick, chosen, photo, onChoose }: { pick: PlanPick; chosen: boolean; photo?: string; onChoose: () => void }) {
  const { photos, checking } = useGoodPhotos(pick.images)
  return (
    <motion.button type="button" aria-pressed={chosen} onClick={onChoose} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="w-[68%] shrink-0 snap-start self-start text-left">
      <span className="relative block">{checking && !photos.length ? <span className="block aspect-square animate-pulse rounded-[22px] bg-white" /> : <Photo key={photo || photos[0]} url={photo || photos[0]} radius={22} className="bg-white!" />}<Chosen on={chosen} /></span>
      <span className="mt-2 line-clamp-2 leading-tight font-bold">{pick.name}</span>
      {pick.date && <span className="block text-sm font-semibold text-brand">{[formatKey(pick.date), pick.time].filter(Boolean).join(" · ")}</span>}
      <span className="mt-1 line-clamp-3 text-sm text-mute">{pick.why}</span>
    </motion.button>
  )
}
