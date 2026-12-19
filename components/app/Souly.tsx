"use client"

import { AnimatePresence, LayoutGroup, motion } from "framer-motion"
import { ArrowUp, Mic, RotateCcw, X } from "lucide-react"
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react"
import { doubtOf, isReady, type Card, type Doubt } from "@/lib/soulyCards"
import type { CoupleData } from "@/lib/hooks/useCoupleData"
import { Mark } from "./Logo"
import type { View } from "./Plans"
import { Hearts, spring } from "./shapes"
import { Morph } from "./Sheet"
import { SoulyCard } from "./SoulyCard"
import { Voice } from "./SoulyOrb"
import { MAX_SECONDS, useRecorder } from "./useRecorder"
import type { Souly as Talk } from "./useSouly"

const EXAMPLES: Record<View, string[]> = {
  inicio: ["Hace dos semanas fuimos a esquiar", "Me gustaría que me regalen unos auriculares", "Hay que comprar café y una lámpara"],
  planes: ["En mayo fuimos a un concierto", "El sábado cenamos con mis padres", "Buscanos algo romántico para el finde"],
  wishlist: ["Unos auriculares para correr", "Un perfume de hasta 80 euros"],
  compras: ["Café, leche y papel de cocina", "Una freidora de aire de hasta 100 euros"],
}
const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim()
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`

/** En el iPhone el teclado tapa lo que está fijo abajo: la hoja se achica a lo que queda a la vista. */
function useKeyboard(): CSSProperties | undefined {
  const [frame, setFrame] = useState<CSSProperties>()
  useEffect(() => {
    const v = window.visualViewport
    if (!v) return
    const fit = () => setFrame(window.innerHeight - v.height > 120 && v.scale === 1 ? { top: v.offsetTop + 8, bottom: "auto", height: v.height - 8 } : undefined)
    v.addEventListener("resize", fit)
    v.addEventListener("scroll", fit)
    return () => { v.removeEventListener("resize", fit); v.removeEventListener("scroll", fit) }
  }, [])
  return frame
}

export function Souly({ talk, data, view, onClose, go }: { talk: Talk; data: CoupleData; view: View; onClose: () => void; go: (v: View) => void }) {
  const { turns, cards, phase, failure } = talk
  const partner = data.partner?.name
  const [text, setText] = useState("")
  const field = useRef<HTMLTextAreaElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const said = useRef<HTMLDivElement>(null)
  const frame = useKeyboard()

  const doubts = cards.flatMap((c) => doubtOf(c, partner) ?? [])
  const doubt = phase === "idle" ? doubts[0] ?? null : null
  const asking = doubt?.card.id
  const ready = cards.filter((c) => isReady(c))
  const pending = cards.filter((c) => !c.out && (c.state === "draft" || c.state === "failed"))
  const thinking = phase === "hearing" || phase === "reading"
  const empty = !turns.length && !cards.length && !thinking && !failure

  const mic = useRecorder({ onDone: (audio) => talk.hear(audio, view, doubt), onProblem: talk.micProblem })
  const listen = () => { talk.calm(); field.current?.blur(); void mic.start() }
  const recording = mic.state !== "off"

  const names = new Set([...data.activities.map((a) => a.name), ...(data.config?.wishlist ?? []).map((i) => i.name), ...(data.config?.shopping ?? []).filter((i) => !i.boughtBy).map((i) => i.name)].map(plain))

  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`
  }, [text, recording])

  // Al contestar, queda arriba lo último que dijeron y abajo lo que entendió.
  const last = turns.at(-1)?.id
  useEffect(() => {
    if (!last && !thinking) return
    const wait = requestAnimationFrame(() => (thinking ? scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }) : said.current?.scrollIntoView({ block: "start", behavior: "smooth" })))
    return () => cancelAnimationFrame(wait)
  }, [last, thinking])
  // La tarjeta por la que pregunta tiene que estar a la vista.
  useEffect(() => {
    if (!asking) return
    const wait = setTimeout(() => scroller.current?.querySelector(`[data-card="${asking}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 300)
    return () => clearTimeout(wait)
  }, [asking])

  function send(words = text) {
    if (!words.trim() || phase !== "idle") return
    setText("")
    talk.tell(words.trim(), view, doubt)
  }
  const saveLabel = phase === "saving" ? "Guardando" : `Guardar ${ready.length}`
  const mine = turns.findLast((t) => t.who === "me")?.id

  return (
    <Morph title="Souly" onClose={onClose} frame={frame}>
      <div className="flex h-full flex-col">
        <header className="flex min-h-20 items-center justify-between gap-3 px-4">
          <button type="button" onClick={onClose} aria-label="Cerrar" data-press="icon" className="grid size-12 shrink-0 place-items-center rounded-full bg-soft"><X /></button>
          <h2 className="flex items-center gap-2 font-bold"><Mark size={26} /> Souly</h2>
          {ready.length > 0 || phase === "saving"
            ? <motion.button type="button" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring} onClick={talk.save} disabled={phase !== "idle" || recording} className="min-h-12 shrink-0 rounded-full bg-brand px-5 font-semibold text-white tabular-nums disabled:opacity-40">{saveLabel}</motion.button>
            : empty ? <span className="size-12" />
            : <button type="button" onClick={() => { talk.restart(); setText("") }} aria-label="Empezar de nuevo" data-press="icon" className="grid size-12 shrink-0 place-items-center rounded-full bg-soft"><RotateCcw size={20} /></button>}
        </header>

        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
          {empty ? (
            <div className="flex min-h-full flex-col justify-end pt-4">
              <p className="px-1 text-[30px] leading-[1.1] font-bold tracking-tight text-balance">Contame todo junto y yo lo separo.</p>
              <p className="mt-3 px-1 text-pretty text-mute">Lo que ya hicieron, lo que van a hacer, lo que quieren de regalo y lo que hay que comprar.</p>
              <ul className="mt-6 space-y-2">
                {EXAMPLES[view].map((e) => <li key={e}><button type="button" data-press="card" onClick={() => { setText(e); field.current?.focus() }} className="min-h-12 w-full rounded-[24px] bg-soft px-5 py-3 text-left font-semibold">{e}</button></li>)}
              </ul>
            </div>
          ) : (
            <LayoutGroup>
              <div role="log" aria-label="Conversación" className="flex flex-col gap-3 pt-1">
                {turns.map((t) => (
                  <motion.div key={t.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
                    {t.who === "me"
                      ? <Mine ref={t.id === mine ? said : undefined} text={t.text} />
                      : <p className="max-w-[92%] px-1 pt-1 text-lg leading-snug font-semibold text-pretty">{t.text}</p>}
                    {t.saved && <Saved cards={t.saved} onUndo={() => talk.undo(t)} go={go} />}
                  </motion.div>
                ))}
                {thinking && (
                  <motion.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3 px-1 py-2">
                    <Mark size={34} loop /><p className="min-w-0 flex-1 font-semibold"><span className="shimmer">{phase === "hearing" ? "Escuchando y separando cada cosa" : "Separando cada cosa"}…</span></p>
                    <button type="button" onClick={talk.cancel} className="min-h-11 rounded-full bg-soft px-4 font-semibold">Cancelar</button>
                  </motion.div>
                )}
                {failure && (
                  <motion.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} role="alert" className="rounded-[24px] bg-soft p-4">
                    <p className="font-semibold text-pretty">{failure.text}</p>
                    {failure.retry && <button type="button" onClick={talk.retry} className="min-h-11 font-semibold text-brand">Probar de nuevo</button>}
                  </motion.div>
                )}
              </div>
              {cards.length > 0 && (
                <ul aria-label="Para guardar" className="mt-4 space-y-3">
                  {cards.map((c) => <SoulyCard key={c.id} card={c} partner={partner} asking={c.id === asking} repeated={names.has(plain(c.name))} onChange={(p) => talk.patch(c.id, p)} />)}
                </ul>
              )}
              {phase === "idle" && pending.length > 2 && <button type="button" onClick={() => pending.forEach((c) => talk.patch(c.id, { out: true }))} className="mx-auto mt-2 block min-h-11 px-4 font-semibold text-mute">Sacar todo</button>}
            </LayoutGroup>
          )}
        </div>

        <div className={`border-t border-line bg-white px-4 pt-3 ${frame ? "pb-3" : "pb-[calc(env(safe-area-inset-bottom)+12px)]"}`}>
          {recording ? (
            <motion.div layoutId="souly-mic" transition={spring} style={{ borderRadius: 32 }} className="bg-brand text-white">
              <motion.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.08 } }} className="flex flex-col items-center gap-3 px-4 pt-5 pb-4">
                <Voice level={mic.level} size={112} />
                <p aria-live="polite" className="font-semibold">{mic.state === "asking" ? "Dejame usar el micrófono" : <>Te escucho <span className="ml-1 tabular-nums opacity-80">{clock(mic.seconds)}{mic.seconds >= MAX_SECONDS - 20 && ` de ${clock(MAX_SECONDS)}`}</span></>}</p>
                <div className="flex w-full gap-3">
                  <button type="button" onClick={mic.cancel} className="min-h-13 flex-1 rounded-full bg-white/20 font-semibold">Cancelar</button>
                  <button type="button" onClick={mic.finish} disabled={mic.state !== "on"} className="min-h-13 flex-1 rounded-full bg-white font-semibold text-brand disabled:opacity-50">Listo</button>
                </div>
              </motion.div>
            </motion.div>
          ) : (
            <>
              <AnimatePresence initial={false} mode="popLayout">
                {doubt && <Question key={doubt.card.id + doubt.kind + doubt.text} doubt={doubt} left={doubts.length} compact={!!frame} patch={talk.patch} send={send} />}
              </AnimatePresence>
              <div className="flex items-end gap-2">
                <textarea ref={field} rows={1} value={text} onChange={(e) => setText(e.target.value)} maxLength={1500} enterKeyHint="send" aria-label="Escribile a Souly"
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }}
                  placeholder={doubt ? "Otra respuesta" : cards.length ? "Agregar o corregir" : "Escribí o hablá"} className="min-h-14 w-full min-w-0 flex-1 resize-none rounded-[28px] bg-soft px-5 py-4 leading-6 placeholder:text-mute" />
                <button type="button" onClick={text.trim() ? () => send() : listen} disabled={phase !== "idle"} aria-label={text.trim() ? "Enviar" : "Hablar"} data-press="icon" className="relative grid size-14 shrink-0 place-items-center text-white disabled:opacity-40">
                  <motion.span layoutId="souly-mic" transition={spring} style={{ borderRadius: 28 }} className="absolute inset-0 bg-brand" />
                  <span className="relative">{text.trim() ? <ArrowUp size={24} /> : <Mic size={24} />}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Morph>
  )
}

/** Lo que dijeron. Si es largo se muestra el principio: importan más las tarjetas. */
function Mine({ ref, text }: { ref?: Ref<HTMLDivElement>; text: string }) {
  const [all, setAll] = useState(false)
  const long = text.length > 130
  return (
    <div ref={ref} className="ml-auto w-fit max-w-[86%] scroll-mt-2 rounded-[24px] rounded-br-lg bg-ink px-4 py-3 text-white">
      <p className={`break-words whitespace-pre-wrap ${long && !all ? "line-clamp-3" : ""}`}>{text}</p>
      {long && <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="-mb-2 min-h-11 font-semibold text-white/75">{all ? "Ver menos" : "Ver todo"}</button>}
    </div>
  )
}

const chip = "inline-flex min-h-11 items-center rounded-full bg-white px-4 font-semibold"

/** Una duda por vez, con la respuesta a un toque. También se puede contestar hablando. */
function Question({ doubt, left, compact, patch, send }: { doubt: Doubt; left: number; /** Con el teclado abierto no hay lugar para los botones. */ compact: boolean; patch: (id: string, p: Partial<Card>) => void; send: (t: string) => void }) {
  const { card } = doubt
  const set = (p: Partial<Card>) => patch(card.id, p)
  return (
    <motion.section aria-label="Duda de Souly" aria-live="polite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className={`mb-3 bg-tint ${compact ? "rounded-[20px] px-4 py-2.5" : "rounded-[28px] p-4"}`}>
      <p className={`leading-snug font-bold text-balance ${compact ? "line-clamp-2" : ""}`}>{doubt.text}</p>
      {!compact && <div className="mt-3 flex flex-wrap gap-2">
        {doubt.kind === "ask" && doubt.options.map((o) => <button key={o} type="button" className={chip} onClick={() => send(o)}>{o}</button>)}
        {doubt.kind === "secret" && <>
          <button type="button" className={chip} onClick={() => set({ shown: true })}>Sí, anotalo</button>
          <button type="button" className={chip} onClick={() => set({ out: true })}>No, sacalo</button>
        </>}
        {doubt.kind === "rating" && <Hearts value={0} onChange={(rating) => set({ rating })} />}
        {doubt.kind === "day" && <>
          {doubt.days.map((d) => <button key={d.key} type="button" className={chip} onClick={() => set({ from: d.key, to: d.key })}>{d.label}</button>)}
          {!doubt.days.length && (
            <label className={`${chip} relative`}>Elegir el día
              <input type="date" min={doubt.min} max={doubt.max} aria-label="Elegir el día" onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* El iPhone lo abre solo. */ } }}
                onChange={(e) => { const v = e.target.value; if (v && (!doubt.min || v >= doubt.min) && (!doubt.max || v <= doubt.max)) set({ from: v, to: v }) }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </label>
          )}
          <button type="button" className={chip} onClick={() => set({ noDay: true })}>{card.when === "past" ? "No me acuerdo" : "Todavía no sé"}</button>
        </>}
        {doubt.kind === "rating" && <button type="button" className={chip} onClick={() => set({ comment: "" })}>Sin nota ni comentario</button>}
      </div>}
      {!compact && left > 1 && <p className="mt-3 text-sm text-mute">Y {left - 1 === 1 ? "una duda más" : `${left - 1} dudas más`}</p>}
    </motion.section>
  )
}

/** Adónde fue a parar lo guardado, y cómo volver atrás. */
function Saved({ cards, onUndo, go }: { cards: Card[]; onUndo: () => void; go: (v: View) => void }) {
  const places = ([["plan", "planes", "Planes"], ["wish", "wishlist", "Wishlist"], ["buy", "compras", "Compras"]] as const).filter(([k]) => cards.some((c) => c.kind === k))
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {places.map(([, view, name]) => <button key={view} type="button" onClick={() => go(view)} className="min-h-11 rounded-full bg-tint px-4 font-semibold text-brand">Ver {name}</button>)}
      <button type="button" onClick={onUndo} className="min-h-11 rounded-full bg-soft px-4 font-semibold">Deshacer</button>
    </div>
  )
}
