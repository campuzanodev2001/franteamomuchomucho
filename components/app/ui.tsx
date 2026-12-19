"use client"

import { motion } from "framer-motion"
import { Plus } from "lucide-react"
import { useContext, type ComponentProps, type ReactNode } from "react"
import { quick, spring } from "./shapes"
import { Origin, originColor } from "./Sheet"

const tones = { brand: "bg-brand text-white", ink: "bg-ink text-white", soft: "bg-soft text-ink", tint: "bg-tint text-brand", danger: "bg-error text-white" }

export function Pill({ tone = "brand", className = "", ...props }: ComponentProps<"button"> & { tone?: keyof typeof tones }) {
  return (
    <button type="button" {...props}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold disabled:opacity-45 ${tones[tone]} ${className}`} />
  )
}

/** Botón de agregar: al tocarlo, su forma crece hasta ser el formulario. */
export function Cta({ id, onClick, className = "", children }: { id: string; onClick: (from: string) => void; className?: string; children: ReactNode }) {
  const open = useContext(Origin) === id
  return (
    <button type="button" data-press="card" onClick={() => onClick(id)}
      className={`relative flex min-h-14 w-full items-center justify-center font-semibold ${id.startsWith("home") ? "text-brand" : "text-white"} ${className}`}>
      {!open && <motion.span layoutId={`composer-${id}`} transition={spring} style={{ borderRadius: 28, backgroundColor: originColor(id) }} className="absolute inset-0" />}
      <span className="relative flex items-center gap-2"><Plus size={20} aria-hidden="true" /> {children}</span>
    </button>
  )
}

export function Section({ title, action, children }: { title: string; action?: { label: string; onClick: () => void }; children: ReactNode }) {
  return (
    <section className="mt-11">
      <div className="mb-3 flex min-h-11 items-center justify-between">
        <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
        {action && <button onClick={action.onClick} className="min-h-11 pl-4 font-semibold text-brand">{action.label}</button>}
      </div>
      {children}
    </section>
  )
}

export function Segmented<T extends string>({ id, options, value, onChange, tone = "soft" }: {
  id: string; tone?: "soft" | "white"; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void
}) {
  return (
    <div className={`flex rounded-full p-1 ${tone === "white" ? "bg-white" : "bg-soft"}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`relative min-h-11 flex-1 rounded-full px-2 text-[15px] font-semibold transition-colors ${value === o.value ? "text-white" : "text-mute"}`}>
          {value === o.value && <motion.span layoutId={id} transition={quick} style={{ borderRadius: 22 }} className="absolute inset-0 bg-ink" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="rounded-[28px] bg-soft p-6 text-mute"><p className="text-pretty">{children}</p>{action && <div className="mt-4">{action}</div>}</div>
}
