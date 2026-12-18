"use client"

import { AnimatePresence, motion } from "framer-motion"
import { useState } from "react"
import { formatKey, planHasPassed, planKey } from "@/lib/dates"
import { score, type CoupleData } from "@/lib/hooks/useCoupleData"
import type { Activity, ActivityStatus } from "@/lib/types"
import { Photo, Score, spring } from "./shapes"
import { Empty, Pill, Segmented } from "./ui"

export type View = "inicio" | "planes" | "wishlist" | "compras"

const weight = { urgent: 0, medium: 1, low: 2 }

export function sortPlans(all: Activity[], status: ActivityStatus): Activity[] {
  const list = all.filter((a) => a.status === status)
  if (status === "todo") return list.sort((a, b) => weight[a.importance] - weight[b.importance])
  const key = (a: Activity) => `${planKey(a) ?? ""} ${a.time ?? ""}`
  return list.sort((a, b) => (status === "done" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))))
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

export function Plans({ data, open, add }: { data: CoupleData; open: (id: string, origin: string) => void; add: () => void }) {
  const { activities, reviews, me, partner } = data
  const count = (s: ActivityStatus) => activities.filter((a) => a.status === s).length
  const [tab, setTab] = useState<ActivityStatus>(() => (count("confirmed") ? "confirmed" : count("todo") ? "todo" : "done"))
  const [query, setQuery] = useState("")
  const q = plain(query.trim())
  const list = sortPlans(activities, tab).filter((p) => !q || plain(`${p.name} ${p.location?.address ?? ""}`).includes(q))

  function caption(p: Activity) {
    if (p.status === "todo") return p.importance === "urgent" ? "Idea · la quieren hacer ya" : "Idea sin fecha"
    const when = [planKey(p) && formatKey(planKey(p)!), p.status === "confirmed" && p.time].filter(Boolean).join(" · ")
    if (p.status === "confirmed") return planHasPassed(p) ? `${when} · ¿Ya lo hicieron?` : when
    const missing = [me, partner].filter((x) => x && !reviews[p.id]?.some((r) => r.author === x.uid))
    if (missing.length === 2) return `${when} · Sin puntuar`
    return missing.length ? `${when} · Falta ${missing[0]!.uid === me?.uid ? "tu nota" : `la nota de ${missing[0]!.name}`}` : when
  }

  return (
    <>
      <h1 className="mb-5 pt-3 text-[38px] leading-none font-bold tracking-tight">Planes</h1>
      <Segmented id="plans-tab" value={tab} onChange={setTab} options={[
        { value: "confirmed", label: "Próximos" }, { value: "todo", label: "Ideas" }, { value: "done", label: "Hechos" }]} />
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" aria-label="Buscar planes"
        className="mt-3 h-12 w-full rounded-full bg-soft px-5 placeholder:text-mute" />
      <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((p) => {
            const avg = score(reviews[p.id])
            return (
              <motion.button layout="position" key={p.id} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}
                transition={spring} onClick={() => open(p.id, "plan")} className="relative block w-full text-left">
                <Photo url={p.photoUrl} layoutId={`plan-${p.id}`} lived={p.status === "done"} radius={32} />
                {avg !== null && <span className="absolute top-3 right-3"><Score value={avg} size={68} /></span>}
                <span className="mt-3 block truncate text-[17px] font-semibold">{p.name}</span>
                <span className="block text-sm text-mute">{caption(p)}</span>
              </motion.button>
            )
          })}
        </AnimatePresence>
      </div>
      {!list.length && <Empty action={!q && <Pill onClick={add}>{tab === "done" ? "Agregar algo que ya hicieron" : "Crear un plan"}</Pill>}>
        {q ? "No hay planes con ese nombre en esta lista." : tab === "done" ? "Lo que ya vivieron aparece acá con la nota de los dos." : tab === "todo" ? "Las ideas sin fecha aparecen acá." : "No hay planes con fecha."}
      </Empty>}
    </>
  )
}
