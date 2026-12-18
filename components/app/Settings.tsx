"use client"

import { motion, useIsPresent, useReducedMotion } from "framer-motion"
import { Camera, X } from "lucide-react"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { formatKey, localKey } from "@/lib/dates"
import { updateMemberName, updateMemberPhoto } from "@/lib/firestore/couples"
import { uploadProfilePhoto } from "@/lib/firestore/gallery"
import { saveAbout, setSince } from "@/lib/firestore/lists"
import { updateUserDisplayName } from "@/lib/firestore/users"
import { score, type CoupleData } from "@/lib/hooks/useCoupleData"
import { usePushNotifications } from "@/lib/hooks/usePushNotifications"
import type { About, UserProfile } from "@/lib/types"
import { formatScore } from "@/lib/utils"
import { Mark } from "./Logo"
import { Avatar } from "./shapes"
import { useReturnFocus } from "./Sheet"

const input = "h-12 w-full min-w-0 appearance-none rounded-[18px] bg-white/15 px-4 text-left text-white placeholder:text-white/90"
const group = { hidden: {}, shown: { transition: { staggerChildren: 0.06, delayChildren: 0.18 } } }
const reveal = { hidden: { opacity: 0, y: 24 }, shown: { opacity: 1, y: 0 } }

/** El violeta sale de la tuerca como una onda y, al cerrar, vuelve a ella. */
export function Settings({ origin, data, coupleId, user, onClose, onMeeting, onUpdateUser, onSignOut }: {
  origin: { x: number; y: number }; data: CoupleData; coupleId: string; user: UserProfile
  onClose: () => void; onMeeting: () => void; onUpdateUser: (p: Partial<UserProfile>) => void; onSignOut: () => void
}) {
  const calm = useReducedMotion()
  const present = useIsPresent()
  useReturnFocus()
  const { permission, requestPermission } = usePushNotifications(coupleId, user.uid)
  const about = data.config?.about[user.uid] ?? {}
  const meeting = data.config?.countdown?.targetDate.toDate()
  const done = data.activities.filter((a) => a.status === "done")
  const scores = done.flatMap((a) => score(data.reviews[a.id]) ?? [])
  const average = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null

  const at = `${origin.x}px ${origin.y}px`
  const small = calm ? { opacity: 0 } : { clipPath: `circle(0px at ${at})` }
  const full = calm ? { opacity: 1 } : { clipPath: `circle(${Math.ceil(Math.hypot(window.innerWidth, window.innerHeight))}px at ${at})` }

  async function save(work: Promise<void>) {
    try { await work; toast("Guardado", { id: "saved", duration: 1500 }) } catch { toast.error("No se pudo guardar") }
  }
  const saveName = (value: string) => {
    onUpdateUser({ displayName: value })
    return save(Promise.all([updateUserDisplayName(user.uid, value), updateMemberName(coupleId, user.uid, value)]).then(() => {}))
  }
  const aboutField = (key: keyof About, label: string, placeholder: string) => (
    <Field label={label} value={about[key] ?? ""} placeholder={placeholder} onSave={(v) => save(saveAbout(coupleId, user.uid, { [key]: v }))} />
  )

  return (
    <motion.div role="dialog" aria-modal="true" aria-label="Ajustes" initial={small} animate={full} exit={small}
      transition={{ duration: calm ? 0.15 : present ? 0.45 : 0.35, ease: [0.3, 0, 0.1, 1] }} onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-brand text-white [&_:focus-visible]:outline-white">
      <button onClick={onClose} autoFocus aria-label="Cerrar ajustes" data-press="icon" className="fixed z-10 grid size-12 -translate-1/2 place-items-center rounded-full bg-white text-brand" style={{ left: origin.x, top: Math.max(origin.y, 36) }}>
        <motion.span initial={{ rotate: -90 }} animate={{ rotate: 0 }} transition={{ duration: 0.4 }}><X /></motion.span>
      </button>
      <motion.div variants={group} initial="hidden" animate="shown"
        className="mx-auto max-w-lg px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <motion.h1 variants={reveal} className="text-[38px] leading-tight font-bold tracking-tight">Ajustes</motion.h1>

        <motion.dl variants={reveal} className="mt-6 grid grid-cols-3 gap-3">
          {[[done.length, "hechos"], [average === null ? "–" : formatScore(average), "nota media"], [data.activities.length - done.length, "por hacer"]].map(([n, label]) => (
            <div key={label} className="flex flex-col-reverse"><dt className="text-white/85">{label}</dt><dd className="text-[40px] leading-none font-bold tracking-tight tabular-nums">{n}</dd></div>
          ))}
        </motion.dl>

        <Group title="Vos">
          <div className="flex items-end gap-4">
            <ProfilePhoto current={data.me?.photo} name={user.displayName} onFile={async (f) => updateMemberPhoto(coupleId, user.uid, await uploadProfilePhoto(coupleId, f))} />
            <div className="flex-1"><Field label="Cómo te llamás" value={user.displayName} required onSave={saveName} /></div>
          </div>
          {aboutField("city", "Tu ciudad", "Para proponer planes cerca")}
        </Group>

        <Group title="Tus talles y gustos" note={`${data.partner?.name ?? "Tu pareja"} los ve en tu wishlist, y la IA los usa al buscar.`}>
          <div className="grid grid-cols-3 gap-3">
            {aboutField("clothes", "Ropa", "M")}
            {aboutField("shoes", "Calzado", "42")}
            {aboutField("ring", "Anillo", "14")}
          </div>
          {aboutField("likes", "Gustos", "Colores, marcas, lo que no te va")}
        </Group>

        <Group title="Ustedes">
          <label className="block"><span className="mb-1.5 block text-white/85">Juntos desde</span>
            <input type="date" max={localKey(new Date())} value={data.config?.since ?? ""} onChange={(e) => e.target.value && save(setSince(coupleId, e.target.value))} className={`${input} scheme-dark`} />
          </label>
          <button onClick={onMeeting} className="flex min-h-12 w-full items-center justify-between gap-3 text-left">
            <span>Próximo encuentro</span><span className="font-bold">{meeting ? formatKey(localKey(meeting)) : "Poner fecha"}</span>
          </button>
        </Group>

        <Group title="Avisos">
          {permission === "granted" ? <p>Activados en este dispositivo.</p>
            : permission === "denied" ? <p>Están bloqueados. Se activan desde los ajustes del iPhone, en Notificaciones.</p>
            : permission === "default" ? <button onClick={requestPermission} className="min-h-12 w-full rounded-full bg-white font-semibold text-brand">Activar avisos</button>
            : <p className="text-pretty">Para recibirlos en iPhone, agregá Soulies a la pantalla de inicio: Compartir y después Agregar a inicio.</p>}
        </Group>

        <motion.div variants={reveal} className="mt-12 flex items-center justify-between">
          <button onClick={onSignOut} className="min-h-12 font-semibold underline underline-offset-4">Cerrar sesión</button>
          <Mark size={40} joined colors={["#ffffff", "#0e0c12"]} />
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <motion.section variants={reveal} className="mt-10">
      <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
      {note && <p className="mt-1 text-pretty text-white/85">{note}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </motion.section>
  )
}

/** Se ve enseguida y sube de fondo. Si falla, vuelve la anterior. */
function ProfilePhoto({ current, name, onFile }: { current?: string; name: string; onFile: (f: File) => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : undefined), [file])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  async function pick(next?: File) {
    if (!next) return
    if (!next.type.startsWith("image/")) return void toast.error("Ese archivo no es una imagen")
    setFile(next)
    setBusy(true)
    try { await onFile(next); toast.success("Foto de perfil cambiada") } catch { setFile(null); toast.error("No se pudo subir la foto") }
    setBusy(false)
  }

  return (
    <button type="button" disabled={busy} onClick={() => input.current?.click()} aria-label="Cambiar foto de perfil" className="relative shrink-0 rounded-full">
      <span className={busy ? "block animate-pulse" : "block"}><Avatar key={preview ?? current} src={preview ?? current} name={name} size={84} /></span>
      <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full bg-white text-brand"><Camera size={18} aria-hidden="true" /></span>
      <input ref={input} type="file" accept="image/*" hidden onClick={(e) => e.stopPropagation()} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = "" }} />
    </button>
  )
}

/** Guarda solo al salir del campo: no hace falta botón. */
function Field({ label, value, placeholder, required, onSave }: { label: string; value: string; placeholder?: string; required?: boolean; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  function commit() {
    const next = draft.trim()
    if (required && !next) return setDraft(value)
    if (next !== value) onSave(next)
  }
  return (
    <label className="block min-w-0"><span className="mb-1.5 block text-white/85">{label}</span>
      <input value={draft} placeholder={placeholder} maxLength={120} enterKeyHint="done" onChange={(e) => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className={input} />
    </label>
  )
}
