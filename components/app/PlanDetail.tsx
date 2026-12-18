"use client"

import { LayoutGroup, motion, useIsPresent } from "framer-motion"
import { CalendarPlus, ExternalLink, MapPin, Pencil, Plus, Trash2, X } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useRef, useState, type ReactNode, type RefObject } from "react"
import { toast } from "sonner"
import { formatKey, localKey, planHasPassed, planKey } from "@/lib/dates"
import { completePlan, deleteActivity, setPlanPhoto } from "@/lib/firestore/activities"
import { deletePhoto, MAX_VIDEO_MB, uploadMedia } from "@/lib/firestore/gallery"
import { setReview } from "@/lib/firestore/reviews"
import { planPhotos, score, type CoupleData, type Person } from "@/lib/hooks/useCoupleData"
import { isVideo } from "@/lib/media"
import { storeName } from "@/lib/linkPreview"
import type { NotificationEvent } from "@/lib/notifications"
import type { Activity, GalleryPhoto, Review } from "@/lib/types"
import { formatScore, getCalendarUrl, getMapsUrl, getStaticMapUrl } from "@/lib/utils"
import { Carousel, showSlide } from "./Carousel"
import { Avatar, Hearts, Photo, PlayMark, Rating, Shape, spring } from "./shapes"
import { useReturnFocus } from "./Sheet"
import { Cta, Pill } from "./ui"
import { Viewer } from "./Viewer"

export function PlanDetail({ plan, origin, inert, data, coupleId, me, onClose, onEdit, onCover, notify }: {
  plan: Activity; origin: string; inert: boolean; data: CoupleData; coupleId: string; me: Person
  onClose: () => void; onEdit: () => void; onCover: (from: string) => void; notify: (e: NotificationEvent, p: { id: string; name: string }) => void
}) {
  const [confirming, setConfirming] = useState(false)
  const reviews = data.reviews[plan.id] ?? []
  const mine = reviews.find((r) => r.author === me.uid)
  const done = plan.status === "done"
  const avg = score(reviews)
  const gallery = data.galleries[plan.id] ?? []
  const photos = planPhotos(plan, gallery)
  const viewer = useViewer()
  const present = useIsPresent()
  useReturnFocus()
  const hero = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const key = planKey(plan)
  const calendar = !done && getCalendarUrl(plan)

  async function remove() {
    try {
      await deleteActivity(coupleId, plan.id)
      onClose()
    } catch { toast.error("No se pudo eliminar el plan") }
  }

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={plan.name} inert={inert || !present} className={`fixed inset-0 z-40 overflow-y-auto overscroll-contain ${present ? "" : "pointer-events-none"}`}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="fixed inset-0 bg-white" />
      <div className="relative mx-auto max-w-lg overflow-x-clip pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <div ref={hero} className="relative">
          <Carousel id={plan.id} urls={photos} layoutId={`${origin}-${plan.id}`} lived={done} radius={0} onTap={photos.length ? () => viewer.open("hero") : undefined} />
          {!photos.length && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="absolute inset-x-0 bottom-6 flex justify-center">
              <Cta id="cover" onClick={onCover} className="w-auto! px-6">Agregar portada</Cta>
            </motion.div>
          )}
        </div>
        {/* El texto entra cuando la foto ya pasó por ahí. */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.1, duration: 0.18 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
          <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+12px)] flex justify-between">
            <button onClick={onClose} aria-label="Cerrar" autoFocus data-press="icon" className="grid size-12 place-items-center rounded-full bg-white"><X /></button>
            <button onClick={onEdit} aria-label="Editar plan" data-press="icon" className="grid size-12 place-items-center rounded-full bg-white"><Pencil size={20} /></button>
          </div>
          <LayoutGroup>
          <div className="px-5 pt-5">
            <h1 className="text-[32px] leading-[1.08] font-bold tracking-tight text-balance break-words">{plan.name}</h1>
            <p className="mt-2 text-mute">{key ? [formatKey(key), !done && plan.time].filter(Boolean).join(" · ") : "Idea sin fecha"}</p>

            {!done && <DonePanel plan={plan} coupleId={coupleId} me={me} notify={notify} />}

            {!done && (
              <motion.div layout="position" transition={spring} className="mt-3 flex gap-3">
                {calendar ? <a href={calendar} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-soft font-semibold"><CalendarPlus size={20} /> Al calendario</a>
                  : <Pill tone="soft" className="flex-1" onClick={onEdit}><CalendarPlus size={20} /> Poner fecha</Pill>}
              </motion.div>
            )}

            {done && (
              <section className="mt-8">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="text-[22px] font-bold tracking-tight">Sus notas</h2>
                  {avg !== null && reviews.length > 1 && <p className="text-mute">Promedio <span className="font-bold text-ink">{formatScore(avg)}</span></p>}
                </div>
                <MyReview review={mine} plan={plan} coupleId={coupleId} me={me} notify={notify} />
                {data.partner && <motion.div layout="position" transition={spring} className="mt-3 rounded-[28px] bg-soft p-5"><ReviewCard person={data.partner} review={reviews.find((r) => r.author !== me.uid)} /></motion.div>}
              </section>
            )}
            {done && <motion.div layout="position" transition={spring}><Gallery coupleId={coupleId} planId={plan.id} uid={me.uid} photos={gallery} gridRef={grid} onOpen={(url) => { showSlide(plan.id, photos.indexOf(url)); viewer.open("grid") }} /></motion.div>}

            <motion.div layout="position" transition={spring} className={done ? "mt-8" : ""}>
              {plan.location && <MapLink location={plan.location} />}
              {plan.link && (
                <a href={plan.link} target="_blank" rel="noreferrer" data-press="card" className="mt-3 flex min-h-14 items-center gap-3 rounded-[28px] bg-soft px-5">
                  <span className="flex-1 truncate font-semibold">{storeName(plan.link)}</span><ExternalLink size={18} className="shrink-0 text-brand" />
                </a>
              )}
            </motion.div>

            <motion.div layout transition={spring} style={{ borderRadius: 28 }} className={`mt-10 ${confirming ? "bg-soft p-5" : ""}`}>
              {confirming ? (
                <>
                  <p className="font-semibold">¿Eliminar este plan? No se puede deshacer.</p>
                  <div className="mt-4 flex gap-3">
                    <Pill tone="danger" className="flex-1" onClick={remove}>Eliminar</Pill>
                    <Pill tone="soft" className="flex-1 bg-white!" onClick={() => setConfirming(false)}>Conservar</Pill>
                  </div>
                </>
              ) : <button onClick={() => setConfirming(true)} className="flex min-h-12 w-full items-center justify-center gap-2 font-semibold text-error"><Trash2 size={18} /> Eliminar plan</button>}
            </motion.div>
          </div>
          </LayoutGroup>
        </motion.div>
      </div>
      {viewer.from && photos.length > 0 && (
        <Viewer id={plan.id} urls={photos} onClose={viewer.close}
          source={(i) => (viewer.from === "grid" && grid.current?.querySelector<HTMLElement>(`[data-url="${CSS.escape(photos[i])}"]`)) || (hero.current?.querySelector<HTMLElement>(`[data-shot="${i}"]`) ?? null)}
          canDelete={(url) => gallery.find((g) => g.url === url)?.uploadedBy === me.uid}
          onDelete={async (url) => {
            const photo = gallery.find((g) => g.url === url)
            try {
              if (photo) await deletePhoto(coupleId, plan.id, photo.id, photo.cloudinaryId, isVideo(url))
              if (plan.photoUrl === url) await setPlanPhoto(coupleId, plan.id, "")
            } catch { toast.error(`No se pudo eliminar ${isVideo(url) ? "el video" : "la foto"}`) }
          }} />
      )}
    </motion.div>
  )
}

/** La galería abierta vive en la URL: el gesto de volver cierra la foto y no el plan entero. */
function useViewer() {
  const from = useSearchParams().get("foto")
  const pushed = useRef(false)
  function open(where: "hero" | "grid") {
    pushed.current = true
    window.history.pushState(null, "", `${location.pathname}${location.search}&foto=${where}`)
  }
  function close() {
    if (pushed.current) window.history.back()
    else window.history.replaceState(null, "", location.pathname + location.search.replace(/&foto=\w+/, ""))
    pushed.current = false
  }
  return { from, open, close }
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
    <a href={getMapsUrl(location)} target="_blank" rel="noreferrer" data-press="card" className="mt-3 block overflow-hidden rounded-[28px] bg-soft">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {map && !failed && <img src={map} alt="" onError={() => setFailed(true)} className="h-32 w-full object-cover" />}
      <span className="flex min-h-14 items-center gap-3 px-5 py-3"><MapPin size={20} className="shrink-0 text-brand" /><span className="flex-1">{location.address}</span><span className="font-semibold text-brand">Ir</span></span>
    </a>
  )
}

function ReviewCard({ person, review, children }: { person: Person; review?: Review; children?: ReactNode }) {
  return (
    <>
      <div className="flex min-h-9 items-center gap-3">
        <Avatar src={person.photo} name={person.name} size={36} />
        <span className="min-w-0 flex-1 truncate font-semibold">{person.name}</span>
        {review ? <Rating value={review.rating} /> : <span className="text-mute">Todavía sin nota</span>}
      </div>
      {review?.comment && <p className="mt-3 text-[17px] leading-snug text-pretty break-words whitespace-pre-line">{review.comment}</p>}
      {children}
    </>
  )
}

/** Publicada se ve como la de la otra persona; el formulario aparece sólo para escribirla o cambiarla. */
function MyReview({ review, plan, coupleId, me, notify }: { review?: Review; plan: Activity; coupleId: string; me: Person; notify: (e: NotificationEvent, p: { id: string; name: string }) => void }) {
  const [editing, setEditing] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState("")
  const [busy, setBusy] = useState(false)
  const form = editing || !review

  function edit() {
    setRating(review?.rating ?? 0)
    setComment(review?.comment ?? "")
    setEditing(true)
  }
  async function save() {
    setBusy(true)
    try {
      await setReview(coupleId, plan.id, me.uid, { rating, comment: comment.trim() }, me.name, me.photo || undefined)
      notify(review ? "review_updated" : "review_created", plan)
      setEditing(false)
    } catch { toast.error("No se pudo guardar tu nota") }
    setBusy(false)
  }

  return (
    <motion.div layout transition={spring} style={{ borderRadius: 28 }} className="overflow-hidden bg-tint p-5">
      <motion.div key={form ? "form" : "note"} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
        {form ? (
          <>
            <div className="mb-3 flex items-center gap-3"><Avatar src={me.photo} name={me.name} size={36} /><span className="font-semibold">Tu nota</span></div>
            <Hearts value={rating} onChange={setRating} />
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} aria-label="Tu comentario" placeholder="Un recuerdo, si querés"
              className="mt-3 w-full resize-none rounded-[20px] bg-white px-4 py-3 placeholder:text-mute" />
            <div className="mt-3 flex gap-3">
              {review && <Pill tone="soft" className="flex-1 bg-white!" disabled={busy} onClick={() => setEditing(false)}>Cancelar</Pill>}
              <Pill className="flex-1" disabled={busy || !rating} onClick={save}>{busy ? "Guardando…" : review ? "Guardar" : "Publicar"}</Pill>
            </div>
          </>
        ) : (
          <ReviewCard person={me} review={review}>
            <button onClick={edit} className="-mb-2 mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
              <Pencil size={16} aria-hidden="true" /> {review.comment ? "Editar nota" : "Agregar un recuerdo"}
            </button>
          </ReviewCard>
        )}
      </motion.div>
    </motion.div>
  )
}

const MAX_PHOTOS = 5

function Gallery({ coupleId, planId, uid, photos, gridRef, onOpen }: {
  coupleId: string; planId: string; uid: string; photos: GalleryPhoto[]; gridRef: RefObject<HTMLDivElement | null>; onOpen: (url: string) => void
}) {
  /** Null: nada subiendo. En un video, cuánto lleva. */
  const [sent, setSent] = useState<number | null>(null)
  const file = useRef<HTMLInputElement>(null)

  async function upload(f?: File) {
    if (!f) return
    const video = f.type.startsWith("video/")
    if (!video && !f.type.startsWith("image/")) return void toast.error("Ese archivo no es una foto ni un video")
    if (video && f.size > MAX_VIDEO_MB * 1e6) return void toast.error(`El video pesa más de ${MAX_VIDEO_MB} MB. Recortalo un poco y probá de nuevo.`)
    setSent(0)
    try { await uploadMedia(coupleId, planId, uid, f, setSent) } catch { toast.error(`No se pudo subir ${video ? "el video" : "la foto"}`) }
    setSent(null)
  }

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-[22px] font-bold tracking-tight">Fotos y videos</h2>
      <div ref={gridRef} className="grid grid-cols-2 gap-3">
        {photos.map((p) => <button key={p.id} data-url={p.url} data-press="card" style={{ borderRadius: 24 }} onClick={() => onOpen(p.url)} aria-label={isVideo(p.url) ? "Ver video" : "Ver foto"} className="relative"><Photo url={p.url} radius={24} />{isVideo(p.url) && <PlayMark />}</button>)}
        {photos.length < MAX_PHOTOS && (
          <button disabled={sent !== null} onClick={() => file.current?.click()} className="grid aspect-square place-content-center justify-items-center gap-2 rounded-[24px] bg-soft font-semibold text-brand">
            <Plus /> <span aria-live="polite" className="tabular-nums">{sent === null ? "Foto o video" : sent ? `Subiendo ${Math.round(sent * 100)} %` : "Subiendo…"}</span>
          </button>
        )}
      </div>
      <input ref={file} type="file" accept="image/*,video/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = "" }} />
    </section>
  )
}
