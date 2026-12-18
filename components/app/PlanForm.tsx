"use client"

import { AnimatePresence, motion } from "framer-motion"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { dayKey, keyHasPassed, localKey } from "@/lib/dates"
import { createPlan, setPlanPhoto, updatePlan } from "@/lib/firestore/activities"
import { copyHeroPhoto, uploadHeroPhoto } from "@/lib/firestore/gallery"
import { setReview } from "@/lib/firestore/reviews"
import { useGoodPhotos } from "@/lib/hooks/useGoodPhotos"
import type { Person } from "@/lib/hooks/useCoupleData"
import type { NotificationEvent } from "@/lib/notifications"
import { attachPlaces } from "@/lib/places"
import type { About, Activity, ActivityLocation, ImportanceLevel, PlanPick } from "@/lib/types"
import { Assistant, PlanCard } from "./Assistant"
import { PhotoPicker } from "./PhotoPicker"
import { Hearts } from "./shapes"
import { field, Label, Sheet } from "./Sheet"
import { Segmented } from "./ui"

type Mode = "idea" | "date" | "done"

export function PlanForm({ plan, day: initialDay, coupleId, me, about, onClose, notify }: {
  plan?: Activity; day?: string; coupleId: string; me: Person; about?: Partial<About>
  onClose: () => void; notify: (e: NotificationEvent, p: { id: string; name: string }) => void
}) {
  const today = localKey(new Date())
  const startDay = plan?.date ? dayKey(plan.date) : initialDay ?? ""
  const wasDone = plan?.status === "done"
  const [name, setName] = useState(plan?.name ?? "")
  const [mode, setMode] = useState<Mode>(() => wasDone || (!plan && startDay && startDay < today) ? "done" : startDay ? "date" : "idea")
  const [day, setDay] = useState(startDay)
  const [time, setTime] = useState(plan?.time ?? "")
  const [location, setLocation] = useState<ActivityLocation | null>(plan?.location ?? null)
  const [importance, setImportance] = useState<ImportanceLevel>(plan?.importance ?? "medium")
  const [rating, setRating] = useState(0)
  const [photo, setPhoto] = useState<File | null>(null)
  const [options, setOptions] = useState<string[]>([])
  const [tapped, setTapped] = useState("")
  /** Vino de la IA: si no tocan ninguna, queda la primera foto. */
  const [suggested, setSuggested] = useState(false)
  const [fromAi, setFromAi] = useState(false)
  const { photos: good } = useGoodPhotos(options)
  const webPhoto = photo ? "" : tapped || (suggested ? good[0] ?? "" : "")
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

  function choose(pick: PlanPick) {
    setName(pick.name)
    setLink(pick.url)
    setOptions(pick.images)
    setTapped("")
    setSuggested(true)
    setFromAi(true)
    if (pick.place) setLocation({ address: pick.place })
    if (pick.date && !wasDone) { setMode("date"); setDay(pick.date); setTime(pick.time) }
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
      if (rating && mode === "done") await setReview(coupleId, id, me.uid, { rating, comment: "" }, me.name, me.photo || undefined)
      if (webPhoto && !photo) await setPlanPhoto(coupleId, id, webPhoto)
      notify(plan ? "activity_updated" : "activity_created", { id, name: input.name })
      onClose()
      // La foto sube después: no hace falta esperarla para seguir.
      if (photo) toast.promise(uploadHeroPhoto(coupleId, id, photo).then((url) => setPlanPhoto(coupleId, id, url)), {
        loading: "Subiendo la foto…", success: "Foto guardada", error: "El plan quedó guardado, pero la foto no subió",
      })
      // Copia propia, por si la web de origen borra la imagen. Si no se puede, queda la original.
      else if (webPhoto) copyHeroPhoto(coupleId, id, webPhoto).then((url) => setPlanPhoto(coupleId, id, url)).catch(() => {})
    } catch {
      toast.error("No se pudo guardar el plan. Probá de nuevo.")
      setBusy(false)
    }
  }

  const picker = (
    <PhotoPicker options={options} current={plan?.photoUrl} selected={webPhoto || plan?.photoUrl || ""} file={photo} onFile={setPhoto}
      onSelect={(url) => { setPhoto(null); setTapped(url === plan?.photoUrl ? "" : url); setSuggested(false) }}
      onFound={(urls) => { if (webPhoto) setTapped(webPhoto); setOptions([...new Set([...urls, ...options])]) }} />
  )

  return (
    <Sheet title={plan ? "Editar plan" : "Nuevo plan"} onClose={onClose} onSave={save} disabled={busy || !name.trim() || (mode !== "idea" && !day && !wasDone)}>
      <input autoFocus={!plan} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Nombre del plan" placeholder="¿Qué quieren hacer?"
        enterKeyHint="done" className="w-full bg-transparent py-1 text-[26px]! font-bold tracking-tight outline-none placeholder:text-mute/60" />

      {!wasDone && (
        <Assistant<PlanPick> kind="plan" request={name} about={about} day={mode === "date" ? day : ""} label="Armar el plan con IA" busy="Buscando planes"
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
              <div className="rounded-[28px] bg-tint p-5"><p className="mb-3 font-semibold">¿Qué tal estuvo?</p><Hearts value={rating} onChange={setRating} /></div>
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
