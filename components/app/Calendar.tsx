"use client"

import { AnimatePresence, motion } from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"
import { formatKey, localKey, planKey } from "@/lib/dates"
import type { Activity } from "@/lib/types"
import { Photo, Shape, spring } from "./shapes"

export function Calendar({ plans, meeting, onOpen, onAdd }: {
  plans: Activity[]; meeting: string | null; onOpen: (id: string, origin: string) => void; onAdd: (day: string) => void
}) {
  const today = localKey(new Date())
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [day, setDay] = useState<string | null>(null)

  const byDay = new Map<string, Activity[]>()
  for (const p of plans) {
    const key = planKey(p)
    if (key) byDay.set(key, [...(byDay.get(key) ?? []), p])
  }
  const offset = (month.getDay() + 6) % 7
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const move = (n: number) => { setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1)); setDay(null) }
  const chosen = day ? byDay.get(day) ?? [] : []
  const title = month.toLocaleDateString("es-ES", { month: "long", year: "numeric" })

  return (
    <div className="rounded-[28px] bg-soft p-4">
      <div className="mb-2 flex items-center justify-between">
        <button onClick={() => move(-1)} aria-label="Mes anterior" className="grid size-11 place-items-center"><ChevronLeft /></button>
        <p className="font-bold first-letter:uppercase" aria-live="polite">{title}</p>
        <button onClick={() => move(1)} aria-label="Mes siguiente" className="grid size-11 place-items-center"><ChevronRight /></button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d} aria-hidden="true" className="pb-1 text-sm text-mute">{d}</span>)}
        {Array.from({ length: total }, (_, i) => {
          const key = localKey(new Date(month.getFullYear(), month.getMonth(), i + 1))
          const list = byDay.get(key)
          const lived = !!list?.every((p) => p.status === "done")
          const marked = !!list || key === meeting
          return (
            <button key={key} onClick={() => setDay(day === key ? null : key)} aria-pressed={day === key}
              aria-label={`${formatKey(key)}${list ? `, ${list.length} ${list.length > 1 ? "planes" : "plan"}` : ""}`}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              className={`relative grid h-11 place-items-center ${marked ? "font-bold text-white" : key === today ? "font-bold text-brand" : ""}`}>
              {marked && <motion.span initial={{ scale: 0 }} animate={{ scale: day === key ? 1.15 : 1 }} transition={spring} className="absolute inset-0 grid place-items-center"><Shape lived={lived} size={44} /></motion.span>}
              {!marked && day === key && <motion.span layoutId="cal-day" transition={spring} style={{ borderRadius: 19 }} className="absolute size-[38px] bg-tint" />}
              <span className="relative">{i + 1}</span>
            </button>
          )
        })}
      </div>
      <AnimatePresence initial={false} mode="wait">
        {day && (
          <motion.div key={day} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="space-y-2 pt-3">
              {day === meeting && <p className="rounded-[20px] bg-white p-4 font-semibold">Próximo encuentro</p>}
              {chosen.map((p) => (
                <button key={p.id} onClick={() => onOpen(p.id, "cal")} className="flex w-full items-center gap-3 rounded-[20px] bg-white p-2 text-left">
                  <span className="w-14 shrink-0"><Photo url={p.photoUrl} layoutId={`cal-${p.id}`} lived={p.status === "done"} radius={14} /></span>
                  <span className="min-w-0"><span className="block truncate font-semibold">{p.name}</span><span className="text-sm text-mute">{p.status === "done" ? "Ya lo hicieron" : p.time || "Sin hora"}</span></span>
                </button>
              ))}
              <button onClick={() => onAdd(day)} className="min-h-12 w-full rounded-[20px] font-semibold text-brand">Agregar plan el {formatKey(day)}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
