"use client"

import { AnimatePresence, motion } from "framer-motion"
import { CalendarPlus, ExternalLink, MapPin, Pencil, Plus, Trash2, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { formatKey, localKey, planHasPassed, planKey } from "@/lib/dates"
import { completePlan, deleteActivity } from "@/lib/firestore/activities"
import { deletePhoto, subscribeGallery, uploadPhoto } from "@/lib/firestore/gallery"
import { setReview } from "@/lib/firestore/reviews"
import { score, type CoupleData, type Person } from "@/lib/hooks/useCoupleData"
import { storeName } from "@/lib/linkPreview"
import type { NotificationEvent } from "@/lib/notifications"
import type { Activity, GalleryPhoto, Review } from "@/lib/types"
import { getCalendarUrl, getMapsUrl, getStaticMapUrl } from "@/lib/utils"
import { Avatar, Hearts, Photo, Score, Shape, spring } from "./shapes"
import { Pill } from "./ui"

export function PlanDetail({ plan, origin, data, coupleId, me, onClose, onEdit, notify }: {
  plan: Activity; origin: string; data: CoupleData; coupleId: string; me: Person
  onClose: () => void; onEdit: () => void; notify: (e: NotificationEvent, p: { id: string; name: string }) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const reviews = data.reviews[plan.id] ?? []
  const mine = reviews.find((r) => r.author === me.uid)
  const done = plan.status === "done"
  const avg = score(reviews)
  const key = planKey(plan)
  const calendar = !done && getCalendarUrl(plan)

  async function remove() {
    try {
      await deleteActivity(coupleId, plan.id)
      onClose()
    } catch { toast.error("No se pudo eliminar el plan") }
  }

  return (
    <motion.div layoutScroll role="dialog" aria-modal="true" aria-label={plan.name} className="fixed inset-0 z-40 overflow-y-auto overscroll-contain">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="fixed inset-0 bg-white" />
      <div className="relative mx-auto max-w-lg overflow-x-clip pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <Photo url={plan.photoUrl} layoutId={`${origin}-${plan.id}`} lived={done} radius={0} />
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+12px)] flex justify-between">
            <button onClick={onClose} aria-label="Cerrar" autoFocus className="grid size-12 place-items-center rounded-full bg-white"><X /></button>
            <button onClick={onEdit} aria-label="Editar plan" className="grid size-12 place-items-center rounded-full bg-white"><Pencil size={20} /></button>
          </div>
          <div className="px-5 pt-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-[32px] leading-[1.08] font-bold tracking-tight text-balance break-words">{plan.name}</h1>
                <p className="mt-2 text-mute">{key ? [formatKey(key), !done && plan.time].filter(Boolean).join(" · ") : "Idea sin fecha"}</p>
              </div>
              {avg !== null && <Score value={avg} size={76} />}
            </div>

            {!done && <DonePanel plan={plan} coupleId={coupleId} me={me} notify={notify} />}

            {!done && (
              <div className="mt-3 flex gap-3">
                {calendar ? <a href={calendar} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-soft font-semibold"><CalendarPlus size={20} /> Al calendario</a>
                  : <Pill tone="soft" className="flex-1" onClick={onEdit}><CalendarPlus size={20} /> Poner fecha</Pill>}
              </div>
            )}

            {plan.link && (
              <a href={plan.link} target="_blank" rel="noreferrer" className="mt-3 flex min-h-14 items-center gap-3 rounded-[28px] bg-soft px-5">
                <span className="flex-1 truncate font-semibold">{storeName(plan.link)}</span><ExternalLink size={18} className="shrink-0 text-brand" />
              </a>
            )}
            {plan.location && <MapLink location={plan.location} />}

            {done && (
              <section className="mt-8">
                <h2 className="mb-3 text-[22px] font-bold tracking-tight">Sus notas</h2>
                <MyReview key={mine ? "edit" : "new"} review={mine} plan={plan} coupleId={coupleId} me={me} notify={notify} />
                {data.partner && <PartnerReview review={reviews.find((r) => r.author !== me.uid)} person={data.partner} />}
              </section>
            )}
            {done && <Gallery coupleId={coupleId} planId={plan.id} uid={me.uid} />}

            <motion.div layout transition={spring} style={{ borderRadius: 28 }} className={`mt-10 ${confirming ? "bg-soft p-5" : ""}`}>
              {confirming ? (
                <>
                  <p className="font-semibold">¿Eliminar este plan? No se puede deshacer.</p>
                  <div className="mt-4 flex gap-3">
                    <Pill tone="ink" className="flex-1" onClick={remove}>Eliminar</Pill>
                    <Pill tone="tint" className="flex-1" onClick={() => setConfirming(false)}>Conservar</Pill>
                  </div>
                </>
              ) : <button onClick={() => setConfirming(true)} className="flex min-h-12 w-full items-center justify-center gap-2 text-mute"><Trash2 size={18} /> Eliminar plan</button>}
            </motion.div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}

/** El botón crece hasta ser el panel de puntuar; al guardar, el círculo ya es corazón. */
function DonePanel({ plan, coupleId, me, notify }: { plan: Activity; coupleId: string; me: Person; notify: (e: NotificationEvent, p: { id: string; name: string }) => void }) {
  const [open, setOpen] = useState(() => planHasPassed(plan))
  const [day, setDay] = useState(() => localKey(new Date()))
  const [rating, setRating] = useState(0)
  const [busy, setBusy] = useState(false)

  async function finish(withRating: boolean) {
    setBusy(true)
    try {
      if (withRating) await setReview(coupleId, plan.id, me.uid, { rating, comment: "" }, me.name, me.photo || undefined)
      await completePlan(coupleId, plan, day)
      notify("activity_completed", plan)
    } catch {
      toast.error("No se pudo guardar. Probá de nuevo.")
      setBusy(false)
    }
  }

  return (
    <motion.div layout transition={spring} style={{ borderRadius: 28 }} className="mt-6 overflow-hidden bg-brand text-white">
      {open ? (
        <motion.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-5">
          <p className="mb-3 text-lg font-bold">¿Qué tal estuvo?</p>
          <Hearts dark value={rating} onChange={setRating} />
          {!plan.date && (
            <label className="mt-4 flex items-center justify-between gap-3 font-medium">¿Cuándo fue?
              <input type="date" value={day} max={localKey(new Date())} onChange={(e) => e.target.value && setDay(e.target.value)} className="h-11 rounded-full bg-white px-4 text-ink" />
            </label>
          )}
          <div className="mt-5 flex gap-3">
            <button disabled={busy || !rating} onClick={() => finish(true)} className="min-h-12 flex-1 rounded-full bg-white font-semibold text-brand disabled:opacity-60">Guardar nota</button>
            <button disabled={busy} onClick={() => finish(false)} className="min-h-12 px-3 font-semibold">Sin nota</button>
          </div>
        </motion.div>
      ) : (
        <motion.button layout="position" onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center justify-center gap-2 font-semibold"><Shape lived={false} size={20} fill="#ffffff" /> Ya lo hicimos</motion.button>
      )}
    </motion.div>
  )
}

function MapLink({ location }: { location: NonNullable<Activity["location"]> }) {
  const [failed, setFailed] = useState(false)
  const map = getStaticMapUrl(location)
  return (
    <a href={getMapsUrl(location)} target="_blank" rel="noreferrer" className="mt-3 block overflow-hidden rounded-[28px] bg-soft">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {map && !failed && <img src={map} alt="" onError={() => setFailed(true)} className="h-32 w-full object-cover" />}
      <span className="flex min-h-14 items-center gap-3 px-5 py-3"><MapPin size={20} className="shrink-0 text-brand" /><span className="flex-1">{location.address}</span><span className="font-semibold text-brand">Ir</span></span>
    </a>
  )
}

function MyReview({ review, plan, coupleId, me, notify }: { review?: Review; plan: Activity; coupleId: string; me: Person; notify: (e: NotificationEvent, p: { id: string; name: string }) => void }) {
  const [rating, setRating] = useState(review?.rating ?? 0)
  const [comment, setComment] = useState(review?.comment ?? "")
  const [busy, setBusy] = useState(false)
  const changed = rating !== (review?.rating ?? 0) || comment.trim() !== (review?.comment ?? "")

  async function save() {
    setBusy(true)
    try {
      await setReview(coupleId, plan.id, me.uid, { rating, comment: comment.trim() }, me.name, me.photo || undefined)
      notify(review ? "review_updated" : "review_created", plan)
    } catch { toast.error("No se pudo guardar tu nota") }
    setBusy(false)
  }

  return (
    <div className="rounded-[28px] bg-tint p-5">
      <div className="mb-3 flex items-center gap-3"><Avatar src={me.photo} name={me.name} size={36} /><span className="font-semibold">Tu nota</span></div>
      <Hearts value={rating} onChange={setRating} />
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={500} aria-label="Tu comentario" placeholder="Un recuerdo, si querés"
        className="mt-3 w-full resize-none rounded-[20px] bg-white px-4 py-3 placeholder:text-mute" />
      <AnimatePresence initial={false}>
        {changed && rating > 0 && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <Pill className="mt-3 w-full" disabled={busy} onClick={save}>Guardar</Pill>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function PartnerReview({ review, person }: { review?: Review; person: Person }) {
  return (
    <div className="mt-3 rounded-[28px] bg-soft p-5">
      <div className="flex items-center gap-3">
        <Avatar src={person.photo} name={person.name} size={36} />
        <span className="flex-1 font-semibold">{person.name}</span>
        {review ? <Score value={review.rating} size={44} /> : <span className="text-mute">Todavía sin nota</span>}
      </div>
      {review?.comment && <p className="mt-3 text-pretty">{review.comment}</p>}
    </div>
  )
}

const MAX_PHOTOS = 5

function Gallery({ coupleId, planId, uid }: { coupleId: string; planId: string; uid: string }) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [viewing, setViewing] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => subscribeGallery(coupleId, planId, setPhotos), [coupleId, planId])
  const photo = photos.find((p) => p.id === viewing)
  const close = () => { setViewing(null); setAsking(false) }

  async function upload(f?: File) {
    if (!f) return
    setBusy(true)
    try { await uploadPhoto(coupleId, planId, uid, f) } catch { toast.error("No se pudo subir la foto") }
    setBusy(false)
  }
  async function remove(p: GalleryPhoto) {
    try { await deletePhoto(coupleId, planId, p.id, p.cloudinaryId); close() } catch { toast.error("No se pudo eliminar la foto") }
  }

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-[22px] font-bold tracking-tight">Fotos</h2>
      <div className="grid grid-cols-2 gap-3">
        {photos.map((p) => <button key={p.id} onClick={() => setViewing(p.id)} aria-label="Ver foto"><Photo url={p.url} layoutId={`gal-${p.id}`} radius={24} /></button>)}
        {photos.length < MAX_PHOTOS && (
          <button disabled={busy} onClick={() => file.current?.click()} className="grid aspect-square place-content-center justify-items-center gap-2 rounded-[24px] bg-soft font-semibold text-brand">
            <Plus /> {busy ? "Subiendo…" : "Agregar foto"}
          </button>
        )}
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = "" }} />
      <AnimatePresence>
        {photo && (
          <motion.div role="dialog" aria-label="Foto" className="fixed inset-0 z-50 grid place-items-center">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} className="absolute inset-0 bg-ink" />
            <div className="relative w-full max-w-lg"><Photo url={photo.url} layoutId={`gal-${photo.id}`} radius={0} className="object-contain! bg-ink!" /></div>
            <button onClick={close} aria-label="Cerrar foto" className="absolute top-[calc(env(safe-area-inset-top)+12px)] left-4 grid size-12 place-items-center rounded-full bg-white"><X /></button>
            {photo.uploadedBy === uid && (
              <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+20px)] flex gap-3">
                {asking ? <><Pill tone="tint" onClick={() => remove(photo)}>Sí, eliminar</Pill><Pill tone="soft" onClick={() => setAsking(false)}>Conservar</Pill></>
                  : <Pill tone="soft" onClick={() => setAsking(true)}><Trash2 size={18} /> Eliminar foto</Pill>}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
