"use client"

import { AnimatePresence, motion } from "framer-motion"
import { useState } from "react"
import { planDay, planHasPassed, planKey } from "@/lib/dates"
import { planPhotos, type CoupleData, type Person } from "@/lib/hooks/useCoupleData"
import type { Activity, ActivityStatus, Review } from "@/lib/types"
import { Carousel } from "./Carousel"
import { Avatar, spring } from "./shapes"
import { AskSouly } from "./SoulyOrb"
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

export function Plans({ data, open, add, onSouly }: { data: CoupleData; open: (id: string, origin: string) => void; add: () => void; onSouly: (from: string) => void }) {
  const { activities, reviews, galleries, me, partner } = data
  const count = (s: ActivityStatus) => activities.filter((a) => a.status === s).length
  const [tab, setTab] = useState<ActivityStatus>(() => (count("confirmed") ? "confirmed" : count("todo") ? "todo" : "done"))
  const [query, setQuery] = useState("")
  const q = plain(query.trim())
  const list = sortPlans(activities, tab).filter((p) => !q || plain(`${p.name} ${p.location?.address ?? ""}`).includes(q))

  function caption(p: Activity) {
    if (p.status === "todo") return p.importance === "urgent" ? "Idea · la quieren hacer ya" : "Idea sin fecha"
    const when = [planDay(p), p.status === "confirmed" && p.time].filter(Boolean).join(" · ")
    if (p.status === "confirmed") return planHasPassed(p) ? `${when} · ¿Ya lo hicieron?` : when
    return when || "Sin día"
  }

  return (
    <>
      <h1 className="mb-5 pt-3 text-[38px] leading-none font-bold tracking-tight">Planes</h1>
      <Segmented id="plans-tab" value={tab} onChange={setTab} options={[
        { value: "confirmed", label: "Próximos" }, { value: "todo", label: "Ideas" }, { value: "done", label: "Hechos" }]} />
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" aria-label="Buscar planes"
        className="mt-3 h-12 w-full rounded-full bg-soft px-5 placeholder:text-mute" />
      <AskSouly id="planes" onClick={onSouly} className="mt-3" />
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((p) => (
            <motion.article layout="position" key={p.id} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}
              transition={spring} data-press="card" className="rounded-[32px] bg-soft p-2">
              <Carousel id={p.id} urls={planPhotos(p, galleries[p.id])} layoutId={`plan-${p.id}`} lived={p.status === "done"} radius={24} lazy onTap={() => open(p.id, "plan")} />
              <button onClick={() => open(p.id, "plan")} className="flex w-full items-center gap-3 rounded-[24px] px-3 pt-3 pb-2 text-left">
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[17px] leading-snug font-semibold break-words">{p.name}</span>
                  <span className="block text-sm text-mute">{caption(p)}</span>
                  {p.status === "done" && !reviews[p.id]?.some((r) => r.author === me?.uid) && <span className="block text-sm font-semibold text-brand">Falta tu nota</span>}
                </span>
                {p.status === "done" && <Scores people={[me, partner]} reviews={reviews[p.id]} />}
              </button>
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
      {!list.length && <Empty action={!q && <Pill onClick={add}>{tab === "done" ? "Agregar algo que ya hicieron" : "Crear un plan"}</Pill>}>
        {q ? "No hay planes con ese nombre en esta lista." : tab === "done" ? "Lo que ya vivieron aparece acá con la nota de los dos." : tab === "todo" ? "Las ideas sin fecha aparecen acá." : "No hay planes con fecha."}
      </Empty>}
    </>
  )
}

/** La nota de cada uno al lado de su cara. */
function Scores({ people, reviews }: { people: (Person | null)[]; reviews?: Review[] }) {
  return (
    <span className="flex shrink-0 gap-3">
      {people.map((x) => {
        const rating = x && reviews?.find((r) => r.author === x.uid)?.rating
        return x && (
          <span key={x.uid} role="img" aria-label={`${x.name}: ${rating ? `${rating} de 5` : "sin nota"}`} className="flex flex-col items-center gap-0.5">
            <Avatar src={x.photo} name={x.name} size={30} />
            <span className={`text-[17px] leading-tight font-bold tabular-nums ${rating ? "" : "text-mute"}`}>{rating || "–"}</span>
          </span>
        )
      })}
    </span>
  )
}
