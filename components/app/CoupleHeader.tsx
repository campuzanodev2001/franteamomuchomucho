"use client"

import { motion } from "framer-motion"
import { toast } from "sonner"
import { daysSince, localKey } from "@/lib/dates"
import { setSince } from "@/lib/firestore/lists"
import type { Person } from "@/lib/hooks/useCoupleData"
import { Avatar, spring } from "./shapes"

const S = 72 // lado del rombo y diámetro de cada foto
const C = S * 0.3536 // distancia del centro del rombo al centro de cada foto

/** Las dos fotos son los lóbulos del corazón; el rombo violeta, la punta. */
function CoupleHeart({ me, partner }: { me: Person; partner: Person | null }) {
  return (
    <div className="relative shrink-0" style={{ width: S + 2 * C, height: S * 1.56 }}>
      <motion.div initial={{ scale: 0, rotate: 45 }} animate={{ scale: 1, rotate: 45 }} transition={{ ...spring, delay: 0.25 }}
        className="absolute bg-brand" style={{ width: S, height: S, left: C, top: C }} />
      {[me, partner].map((p, i) => (
        <motion.div key={i} initial={{ x: i ? 46 : -46 }} animate={{ x: 0 }} transition={{ ...spring, stiffness: 190, damping: 18 }}
          className="absolute top-0 rounded-full ring-3 ring-white" style={{ left: i ? 2 * C : 0 }}>
          <Avatar src={p?.photo} name={p?.name ?? "?"} size={S} />
        </motion.div>
      ))}
    </div>
  )
}

export function CoupleHeader({ me, partner, since, coupleId }: {
  me: Person; partner: Person | null; since: string | null; coupleId: string
}) {
  const today = localKey(new Date())
  return (
    <section aria-label="Juntos" className="relative mt-5 flex items-center gap-5">
      <CoupleHeart me={me} partner={partner} />
      {/* El campo de fecha cubre el texto: tocarlo abre el selector del sistema. */}
      <div className="relative min-w-0 flex-1">
        {since ? (
          <>
            <p className="text-[44px] leading-none font-bold tracking-tight tabular-nums">{daysSince(since).toLocaleString("es-ES")}</p>
            <p className="mt-1 text-mute">días juntos</p>
          </>
        ) : (
          <>
            <p className="text-xl leading-tight font-bold text-balance">¿Desde cuándo están juntos?</p>
            <p className="mt-1 font-semibold text-brand">Elegir fecha</p>
          </>
        )}
        <input type="date" aria-label="Fecha en que empezaron" max={today} value={since ?? ""}
          onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* el navegador ya lo abre solo */ } }}
          onChange={(e) => e.target.value && setSince(coupleId, e.target.value).catch(() => toast.error("No se pudo guardar la fecha"))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </div>
    </section>
  )
}
