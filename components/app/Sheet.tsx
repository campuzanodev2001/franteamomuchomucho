"use client"

import { motion } from "framer-motion"
import { X } from "lucide-react"
import { createContext, useContext, type ReactNode } from "react"
import { Shape, spring } from "./shapes"

/** Qué botón abrió el formulario: de ése sale y a ése vuelve. */
export const Origin = createContext<string | null>(null)
/** En el inicio los botones de agregar son claros. */
export const originColor = (from: string) => (from.startsWith("home") ? "#ece6fd" : "#5b2be0")

/**
 * El botón que se tocó se transforma en esta hoja: comparten `layoutId`. La forma va
 * separada del contenido para que el texto no se estire en el camino.
 */
export function Sheet({ title, onClose, onSave, saveLabel = "Guardar", disabled, children }: {
  title: string; onClose: () => void; onSave: () => void; saveLabel?: string; disabled?: boolean; children: ReactNode
}) {
  const from = useContext(Origin) ?? "nav"
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.45 }} onClick={onClose} className="absolute inset-0 bg-ink" />
      <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+20px)] bottom-0 mx-auto max-w-lg">
        <motion.div layoutId={`composer-${from}`} initial={{ backgroundColor: originColor(from) }} animate={{ backgroundColor: "#ffffff" }} transition={spring}
          style={{ borderRadius: 32 }} className="absolute inset-x-0 top-0 -bottom-8" />
        <motion.form initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12, duration: 0.2 }}
          onSubmit={(e) => { e.preventDefault(); if (!disabled) onSave() }} className="relative flex h-full flex-col">
          {/* Guardar va arriba: ahí el teclado no lo tapa. */}
          <div className="flex items-center justify-between gap-3 p-4">
            <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-12 place-items-center rounded-full bg-soft"><X /></button>
            <h2 className="truncate font-bold">{title}</h2>
            <button type="submit" disabled={disabled} className="min-h-12 rounded-full bg-brand px-5 font-semibold text-white disabled:opacity-40">{saveLabel}</button>
          </div>
          <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+48px)]">{children}</div>
        </motion.form>
      </div>
    </div>
  )
}

export const field = "h-13 w-full min-w-0 appearance-none rounded-[20px] bg-soft px-4 text-left placeholder:text-mute"

/** Círculo: disponible. Corazón: elegido. */
export function Chosen({ on }: { on: boolean }) {
  return <span className="absolute top-2 right-2 grid size-9 place-items-center rounded-full bg-white"><Shape lived={on} size={24} fill={on ? "#5b2be0" : "#ffffff"} stroke="#5b2be0" /></span>
}

export function Label({ text, children }: { text: string; children: ReactNode }) {
  return <label className="block min-w-0 flex-1"><span className="mb-2 block font-semibold">{text}</span>{children}</label>
}
