"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ChevronDown, Gift, ShoppingBag, X } from "lucide-react"
import { useState } from "react"
import { formatKey, localKey } from "@/lib/dates"
import { coverOf, day, label, lookKey, whenText, type Card } from "@/lib/soulyCards"
import { formatPrice } from "@/lib/utils"
import { Hearts, Photo, Shape, spring } from "./shapes"
import { Chosen, Label } from "./Sheet"
import { Segmented } from "./ui"

const input = "h-13 w-full min-w-0 appearance-none rounded-[20px] bg-white px-4 text-left placeholder:text-mute"
const strip = "no-scrollbar -mx-2 mt-2 flex snap-x scroll-px-2 gap-2 overflow-x-auto px-2"
const BUSY = { plan: "Buscando fotos", search: "Buscando propuestas", wish: "Buscando en tiendas", buy: "Buscando en tiendas" }

/** Una cosa para guardar. Cerrada se entiende de un vistazo; tocándola se corrige. */
export function SoulyCard({ card, partner, asking, repeated, onChange }: {
  card: Card; partner?: string; /** Es la que Souly está preguntando. */ asking: boolean; repeated: boolean; onChange: (p: Partial<Card>) => void
}) {
  const [open, setOpen] = useState(false)
  const { kind, when, state, look } = card
  const search = kind === "plan" && when === "search"
  const locked = state === "saving" || state === "saved"
  const choices = search ? card.ideas.length : card.products.length
  const chosen = card.products.filter((p) => card.picks.includes(p.url))
  const price = chosen.length ? Math.min(...chosen.map((p) => p.price)) : null
  const image = kind === "plan" ? coverOf(card) : chosen[0]?.image ?? ""
  const note = state === "failed" ? "No se guardó" : repeated && state === "draft" ? "Ya tienen algo con ese nombre" : ""

  if (card.out) return (
    <motion.li data-card={card.id} layout="position" transition={spring} className="flex items-center gap-3 pl-4 text-mute">
      <span className="min-w-0 flex-1 truncate line-through">{card.name}</span>
      <button type="button" onClick={() => onChange({ out: false })} aria-label={`Traer de vuelta ${card.name}`} className="min-h-11 px-4 font-semibold text-brand">Deshacer</button>
    </motion.li>
  )

  return (
    <motion.li data-card={card.id} layout="position" transition={spring} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} aria-label={card.name}
      className={`scroll-mt-3 rounded-[28px] p-2 transition-colors ${asking ? "bg-tint" : "bg-soft"}`}>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setOpen(!open)} disabled={locked || search} aria-expanded={open} data-press="card" className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="relative grid size-16 shrink-0 place-items-center">
            {image ? <Photo key={image} url={image} radius={20} className={kind === "plan" ? "" : "bg-white! object-contain!"} />
              : look === "busy" ? <span className="size-16 animate-pulse rounded-[20px] bg-white" />
              : <span className="grid size-16 place-items-center rounded-[20px] bg-white text-brand">{kind === "wish" ? <Gift aria-hidden="true" /> : kind === "buy" ? <ShoppingBag aria-hidden="true" /> : <Shape lived={when === "past"} size={28} />}</span>}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] leading-tight font-semibold text-brand">{label(card, partner)}</span>
            <span className="line-clamp-2 leading-snug font-bold break-words">{card.name}</span>
            <span className={`line-clamp-2 text-sm leading-snug ${state === "failed" ? "font-semibold text-error" : "text-mute"}`}>
              {note || [whenText(card), card.place && !card.name.toLowerCase().includes(card.place.toLowerCase()) ? card.place : "", card.rating ? `${card.rating}\u00a0de\u00a05` : "", price !== null && formatPrice(price)].filter(Boolean).join(" · ")}
            </span>
          </span>
          {!locked && !search && <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-mute transition-transform ${open ? "rotate-180" : ""}`} />}
        </button>
        {locked
          ? <span className="grid size-11 shrink-0 place-items-center" role="img" aria-label={state === "saved" ? "Guardado" : "Guardando"}><motion.span animate={state === "saving" ? { scale: [1, 0.8, 1] } : { scale: 1 }} transition={state === "saving" ? { repeat: Infinity, duration: 0.9 } : spring}><Shape lived={state === "saved"} size={28} /></motion.span></span>
          : <button type="button" onClick={() => onChange({ out: true })} aria-label={`Sacar ${card.name}`} data-press="icon" className="grid size-11 shrink-0 place-items-center text-mute"><X size={18} /></button>}
      </div>

      {look === "busy" && <p className="px-2 pt-2 pb-1 text-sm font-semibold"><span className="shimmer">{BUSY[search ? "search" : kind]}…</span></p>}
      {look === "error" && !locked && (kind !== "plan" || search) && <p className="px-2 pt-1 text-sm text-mute">No pude buscar ahora. <button type="button" onClick={() => onChange({ look: "none" })} className="min-h-11 px-1 font-semibold text-brand">Probar de nuevo</button></p>}
      {look === "ready" && !choices && (search || (kind !== "plan" && !!card.query)) && !locked && <p className="px-2 py-1 text-sm text-mute">{search ? "No encontré propuestas. Contame un poco más." : "No encontré opciones. Se guarda sin link."}</p>}

      {!locked && kind !== "plan" && choices > 0 && (
        <div role="group" aria-label={`Opciones para ${card.name}`} className={strip}>
          {card.products.map((p) => {
            const on = card.picks.includes(p.url)
            return (
              <button key={p.url} type="button" aria-pressed={on} data-press="card" onClick={() => onChange({ picks: on ? card.picks.filter((u) => u !== p.url) : [...card.picks, p.url] })} className="w-[38%] shrink-0 snap-start text-left">
                <span className="relative block"><Photo url={p.image} radius={18} className="bg-white! object-contain!" /><Chosen on={on} /></span>
                <span className="mt-1.5 block px-1 font-bold">{formatPrice(p.price)} <span className="text-[13px] font-medium text-mute">{p.store}</span></span>
                <span className="line-clamp-2 px-1 text-[13px] leading-snug">{p.name}</span>
              </button>
            )
          })}
        </div>
      )}
      {!locked && search && choices > 0 && (
        <>
          <p className="px-2 pt-2 text-sm font-semibold">Elegí una para guardarla</p>
          <div role="group" aria-label={`Propuestas para ${card.name}`} className={strip}>
            {card.ideas.map((i) => (
              <button key={i.name} type="button" data-press="card" className="w-[56%] shrink-0 snap-start text-left"
                onClick={() => onChange({ when: i.date ? "upcoming" : card.from ? "upcoming" : "idea", name: i.name, place: i.place, from: i.date || card.from, to: i.date || card.to, time: i.time, link: i.url, photos: i.images, look: i.images.length ? "ready" : "none", query: "" })}>
                <Photo url={i.images[0]} radius={18} className="bg-white!" />
                <span className="mt-1.5 line-clamp-2 px-1 leading-tight font-bold">{i.name}</span>
                {i.date && <span className="block px-1 text-sm font-semibold text-brand">{[formatKey(i.date), i.time].filter(Boolean).join(" · ")}</span>}
                <span className="line-clamp-3 px-1 text-[13px] text-mute">{i.why}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <AnimatePresence initial={false}>
        {open && !locked && !search && (
          <motion.div key="edit" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <Edit card={card} partner={partner} onChange={onChange} onDone={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  )
}

function Edit({ card, partner, onChange, onDone }: { card: Card; partner?: string; onChange: (p: Partial<Card>) => void; onDone: () => void }) {
  const { kind, when } = card
  const today = localKey(new Date())
  const [name, setName] = useState(card.name)
  const [place, setPlace] = useState(card.place)
  const mode = when === "past" ? "done" : when === "upcoming" && !card.noDay ? "date" : "idea"

  /** Cambiar el nombre, el lugar o el tipo puede pedir otras fotos u otros productos. */
  function apply(p: Partial<Card>) {
    const next = { ...card, ...p }
    if (next.kind !== "plan" && card.kind === "plan") next.query = next.name
    onChange({ ...p, query: next.query, question: "", ...(lookKey(next) !== lookKey(card) ? { look: "none", photos: [], cover: null, products: [], picks: [] } : {}) })
  }
  const commit = () => {
    const p = { name: name.trim() || card.name, place: place.trim() }
    if (p.name !== card.name || p.place !== card.place) apply(card.kind !== "plan" && card.query ? { ...p, query: p.name } : p)
  }
  const setDay = (key: string) => onChange({ from: key, to: key, noDay: !key, when: key && key < today ? "past" : when === "past" && key > today ? "upcoming" : when })

  return (
    <div className="space-y-4 px-1 pt-4 pb-2">
      <Segmented id={`kind-${card.id}`} tone="white" value={kind} onChange={(k) => apply(k === "plan" ? { kind: k, when: "idea" } : { kind: k, when: "idea", from: "", to: "" })}
        options={[{ value: "plan", label: "Plan" }, { value: "wish", label: "Deseo" }, { value: "buy", label: "Compra" }]} />
      <Label text="Nombre"><input value={name} onChange={(e) => setName(e.target.value)} onBlur={commit} maxLength={80} enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className={input} /></Label>
      {kind === "wish" && partner && (
        <Segmented id={`owner-${card.id}`} tone="white" value={card.owner} onChange={(owner) => onChange({ owner })} options={[{ value: "me", label: "Para mí" }, { value: "partner", label: `Para ${partner}` }]} />
      )}
      {kind === "plan" && (
        <>
          <Segmented id={`when-${card.id}`} tone="white" value={mode} onChange={(m) => onChange(m === "idea" ? { when: "idea", from: "", to: "" } : { when: m === "done" ? "past" : "upcoming", noDay: false, ...(day(card) && (m === "done" ? day(card) <= today : day(card) >= today) ? {} : { from: "", to: "" }) })}
            options={[{ value: "idea", label: "Idea" }, { value: "date", label: "Con fecha" }, { value: "done", label: "Ya pasó" }]} />
          {mode !== "idea" && (
            <div className="flex gap-3">
              <Label text="Día"><input type="date" value={day(card)} max={mode === "done" ? today : undefined} onChange={(e) => setDay(e.target.value)} className={input} /></Label>
              {mode === "date" && <Label text="Hora"><input type="time" value={card.time} onChange={(e) => onChange({ time: e.target.value })} className={input} /></Label>}
            </div>
          )}
          {mode === "done" && (
            <div>
              <p className="mb-1 font-semibold">¿Qué tal estuvo?</p>
              <Hearts value={card.rating} onChange={(rating) => onChange({ rating })} />
              <textarea value={card.comment} onChange={(e) => onChange({ comment: e.target.value })} rows={2} maxLength={500} aria-label="Tu comentario" placeholder="Un recuerdo, si querés" className="mt-2 w-full resize-none rounded-[20px] bg-white px-4 py-3 placeholder:text-mute" />
            </div>
          )}
          <Label text="Lugar"><input value={place} onChange={(e) => setPlace(e.target.value)} onBlur={commit} maxLength={120} enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} placeholder="Nombre o dirección" className={input} /></Label>
          {card.photos.length > 0 && (
            <div role="group" aria-label="Portada">
              <div className="flex min-h-11 items-center justify-between"><p className="font-semibold">Portada</p>
                <button type="button" aria-pressed={card.cover === ""} onClick={() => onChange({ cover: card.cover === "" ? null : "" })} className="inline-flex min-h-11 items-center gap-2 px-1 font-semibold text-brand"><Shape lived={card.cover === ""} size={22} fill={card.cover === "" ? "#5b2be0" : "#ffffff"} stroke="#5b2be0" /> Sin portada</button></div>
              <div className={`${strip} mt-0!`}>
                {card.photos.map((url, i) => <button key={url} type="button" aria-pressed={coverOf(card) === url} aria-label={`Foto ${i + 1}`} data-press="card" onClick={() => onChange({ cover: url })} className="relative w-[34%] shrink-0 snap-start"><Photo url={url} radius={18} /><Chosen on={coverOf(card) === url} /></button>)}
              </div>
            </div>
          )}
        </>
      )}
      <button type="button" onClick={() => { commit(); onDone() }} className="min-h-12 w-full rounded-full bg-ink font-semibold text-white">Listo</button>
    </div>
  )
}
