"use client"

import { AnimatePresence, motion } from "framer-motion"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { dayKey, formatKey, keyHasPassed, localKey } from "@/lib/dates"
import { createPlan, updatePlan } from "@/lib/firestore/activities"
import { setReview } from "@/lib/firestore/reviews"
import { useGoodPhotos } from "@/lib/hooks/useGoodPhotos"
import type { Person } from "@/lib/hooks/useCoupleData"
import type { NotificationEvent } from "@/lib/notifications"
import { attachPlaces } from "@/lib/places"
import type { About, Activity, ActivityLocation, ImportanceLevel, PlanDraft, PlanPick } from "@/lib/types"
import { Assistant, PlanCard } from "./Assistant"
import { saveCover } from "./CoverForm"
import { PhotoPicker } from "./PhotoPicker"
import { Hearts, Shape } from "./shapes"
import { field, Label, NameField, Sheet } from "./Sheet"
import { Segmented } from "./ui"

type Mode = "idea" | "date" | "done"

export function PlanForm({ plan, photos = [], day: initialDay, coupleId, me, about, onClose, onCreated, notify }: {
  plan?: Activity; photos?: string[]; day?: string; coupleId: string; me: Person; about?: Partial<About>
  onClose: () => void; onCreated: (id: string) => void; notify: (e: NotificationEvent, p: { id: string; name: string }) => void
}) {
  const today = localKey(new Date())
  const startDay = plan?.date && !plan.approx ? dayKey(plan.date) : initialDay ?? ""
  const wasDone = plan?.status === "done"
  const [name, setName] = useState(plan?.name ?? "")
  const [mode, setMode] = useState<Mode>(() => wasDone || (!plan && startDay && startDay < today) ? "done" : startDay ? "date" : "idea")
  const [day, setDay] = useState(startDay)
  const [time, setTime] = useState(plan?.time ?? "")
  const [location, setLocation] = useState<ActivityLocation | null>(plan?.location ?? null)
  const [importance, setImportance] = useState<ImportanceLevel>(plan?.importance ?? "medium")
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [photo, setPhoto] = useState<File | null>(null)
  const [options, setOptions] = useState<string[]>(photos)
  const [tapped, setTapped] = useState("")
  /** Vino de la IA: si no tocan ninguna, queda la primera foto. */
  const [suggested, setSuggested] = useState(false)
  const [fromAi, setFromAi] = useState(false)
  /** Eligieron dejarlo sin portada: vale aunque la IA traiga más fotos. */
  const [bare, setBare] = useState(false)
  const { photos: good } = useGoodPhotos(options)
  const webPhoto = photo || bare ? "" : tapped || (suggested ? good[0] ?? "" : "")
  const [link, setLink] = useState(plan?.link ?? "")
  const [busy, setBusy] = useState(false)
  const place = useRef<HTMLInputElement>(null)

  useEffect(() => (place.current ? attachPlaces(place.current, setLocation) : undefined), [])

  function changeDay(value: string) {
    setDay(value)
    if (value && mode === "date" && keyHasPassed(value)) setMode("done")
    if (value && mode === "done" && value > today && !wasDone) setMode("date")
  }

  function changeMode(next: Mode) {
    setMode(next)
    if (next === "done" && (!day || day > today)) setDay(today)
    if (next === "date" && day && day < today) setDay("")
  }

  /** Lo que había escrito antes de que la IA completara, para poder empezar de nuevo. */
  const before = useRef<(() => void) | null>(null)
  function fill(pick: Pick<PlanPick, "name" | "url" | "images" | "place">) {
    before.current ??= () => { setName(name); setLink(link); setLocation(location); setMode(mode); setDay(day); setTime(time); setOptions(photos); setTapped(""); setSuggested(false); setFromAi(false); setBare(false) }
    setName(pick.name)
    setLink(pick.url)
    setOptions(pick.images)
    setTapped("")
    setSuggested(true)
    setFromAi(true)
    if (pick.place) setLocation({ address: pick.place })
  }
  function choose(pick: PlanPick) {
    fill(pick)
    if (pick.date && !wasDone) { setMode("date"); setDay(pick.date); setTime(pick.time) }
  }
  function applyDraft(draft: PlanDraft) {
    fill(draft)
    setMode(draft.when === "past" ? "done" : draft.when === "upcoming" ? "date" : "idea")
    const fits = draft.when === "past" ? day <= today : day >= today
    setDay(draft.date || (fits ? day : ""))
    setTime(draft.time)
  }
  function restart() {
    before.current?.()
    before.current = null
  }
  async function save() {
    setBusy(true)
    const input = {
      name: name.trim(), importance, done: mode === "done",
      day: mode === "idea" ? null : day || null,
      time: mode === "idea" ? "" : time,
      location: location?.address.trim() ? { ...location, address: location.address.trim() } : null,
      link: link || null,
    }
    try {
      const id = plan ? plan.id : await createPlan(coupleId, me.uid, input)
      if (plan) await updatePlan(coupleId, plan, input)
      if (rating && mode === "done") await setReview(coupleId, id, me.uid, { rating, comment: comment.trim() }, me.name, me.photo || undefined)
      const cover = photo ?? (webPhoto || (bare && plan?.photoUrl ? "" : null))
      if (cover !== null) await saveCover(coupleId, id, cover, !plan)
      notify(plan ? "activity_updated" : "activity_created", { id, name: input.name })
      onClose()
      if (!plan) toast("Plan creado", {
        description: mode === "done" ? "Está en Hechos" : mode === "date" ? `Está en Próximos: ${formatKey(day)}` : "Está en Ideas",
        icon: <Shape lived={mode === "done"} fill="#ffffff" size={22} />, action: { label: "Ver", onClick: () => onCreated(id) },
      })
    } catch {
      toast.error("No se pudo guardar el plan. Probá de nuevo.")
      setBusy(false)
    }
  }

  // Un comentario va siempre con una nota: mejor avisar que perderlo.
  const silent = mode === "done" && !wasDone && !!comment.trim() && !rating
  const picker = (
    <PhotoPicker options={options} current={plan?.photoUrl} selected={bare ? "" : webPhoto || plan?.photoUrl || ""} file={photo} onFile={(f) => { setPhoto(f); setBare(false) }}
      onNone={() => { setPhoto(null); setBare(true) }}
      onSelect={(url) => { setPhoto(null); setBare(false); setTapped(url === plan?.photoUrl ? "" : url); setSuggested(false) }}
      onFound={(urls) => { if (webPhoto) setTapped(webPhoto); setOptions([...new Set([...urls, ...options])]) }} />
  )

  return (
    <Sheet title={plan ? "Editar plan" : "Nuevo plan"} onClose={onClose} onSave={save} disabled={busy || !name.trim() || (mode !== "idea" && !day && !wasDone) || silent}>
      <NameField autoFocus={!plan} value={name} onChange={setName} label="Nombre del plan" placeholder="¿Qué quieren hacer?" />

      {!wasDone && (
        <Assistant<PlanPick> kind="plan" request={name} about={about} day={mode === "idea" ? "" : day} past={mode === "done"} onDraft={applyDraft} onRestart={restart} label="Armar el plan con IA" busy="Armando el plan"
          layout="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4">
          {(pick) => <PlanCard key={pick.name} pick={pick} chosen={name === pick.name} photo={name === pick.name ? webPhoto : ""} onChoose={() => choose(pick)} />}
        </Assistant>
      )}
      {fromAi && picker}

      {!wasDone && <Segmented id="plan-mode" value={mode} onChange={changeMode} options={[
        { value: "idea", label: "Idea" }, { value: "date", label: "Con fecha" }, { value: "done", label: "Ya pasó" }]} />}

      <AnimatePresence mode="wait" initial={false}>
        {mode === "idea" ? (
          <motion.div key="idea" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <p className="mb-2 font-semibold">¿Para cuándo?</p>
            <Segmented id="plan-importance" value={importance} onChange={setImportance} options={[
              { value: "low", label: "Algún día" }, { value: "medium", label: "Pronto" }, { value: "urgent", label: "Ya" }]} />
          </motion.div>
        ) : (
          <motion.div key="day" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="space-y-6">
            <div className="flex gap-3">
              <Label text="Día"><input type="date" value={day} max={mode === "done" ? today : undefined} onChange={(e) => changeDay(e.target.value)} className={field} /></Label>
              {mode === "date" && <Label text="Hora (opcional)"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} /></Label>}
            </div>
            {mode === "done" && !wasDone && (
              <div className="rounded-[28px] bg-tint p-5">
                <p className="mb-3 font-semibold">¿Qué tal estuvo?</p>
                <Hearts value={rating} onChange={setRating} />
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} aria-label="Tu comentario" placeholder="Un recuerdo, si querés"
                  className="mt-3 w-full resize-none rounded-[20px] bg-white px-4 py-3 placeholder:text-mute" />
                <p aria-live="polite" className="text-sm font-semibold text-brand">{silent && <span className="mt-2 block">Elegí los corazones para guardar el comentario.</span>}</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Label text="Lugar (opcional)">
        <input ref={place} value={location?.address ?? ""} onChange={(e) => setLocation(e.target.value ? { address: e.target.value } : null)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Nombre o dirección" autoComplete="off" className={field} />
      </Label>
      {!fromAi && picker}
    </Sheet>
  )
}
