"use client"

import { LayoutGroup, motion, useIsPresent, useReducedMotion } from "framer-motion"
import { X } from "lucide-react"
import { Children, createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Shape, spring } from "./shapes"

/** Qué botón abrió el formulario: de ése sale y a ése vuelve. */
export const Origin = createContext<string | null>(null)
/** En el inicio los botones de agregar son claros. */
export const originColor = (from: string) => (/^(home|souly)-/.test(from) ? "#ece6fd" : "#5b2be0")

/** Al cerrar, el foco vuelve a lo que se había tocado para abrir. */
export function useReturnFocus() {
  const [from] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => () => {
    requestAnimationFrame(() => { if (document.activeElement === document.body && from?.isConnected) from.focus({ preventScroll: true }) })
  }, [from])
}

/**
 * El botón que se tocó se transforma en esta hoja y, al cerrar, la hoja se vuelve el botón:
 * comparten `layoutId`. El contenido va adentro, recortado por la forma, con
 * `layout="position"` para que el texto no se estire en el camino.
 */
export function Sheet({ title, onClose, onSave, saveLabel = "Guardar", disabled, children }: {
  title: string; onClose: () => void; onSave: () => void; saveLabel?: string; disabled?: boolean; children: ReactNode
}) {
  return (
    <Morph title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!disabled) onSave() }} className="flex h-full flex-col">
        {/* Guardar va arriba: ahí el teclado no lo tapa. */}
        <div className="flex items-center justify-between gap-3 p-4">
          <button type="button" onClick={onClose} aria-label="Cerrar" data-press="icon" className="grid size-12 place-items-center rounded-full bg-soft"><X /></button>
          <h2 className="truncate font-bold">{title}</h2>
          <button type="submit" disabled={disabled} className="min-h-12 rounded-full bg-brand px-5 font-semibold text-white disabled:opacity-40">{saveLabel}</button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+48px)]">
          {/* Cuando una parte crece o se achica, las demás la acompañan en vez de saltar. */}
          <LayoutGroup>{Children.toArray(children).map((child, i) => <motion.div key={(child as { key?: string }).key ?? i} layout="position" transition={spring}>{child}</motion.div>)}</LayoutGroup>
        </div>
      </form>
    </Morph>
  )
}

/** Sólo la forma: del botón a la hoja y de vuelta. `frame` la corre cuando aparece el teclado. */
export function Morph({ title, onClose, frame, children }: { title: string; onClose: () => void; frame?: CSSProperties; children: ReactNode }) {
  const [from] = useState(useContext(Origin) ?? "nav")
  const calm = useReducedMotion()
  const present = useIsPresent()
  useReturnFocus()
  return (
    <div inert={!present} className={`fixed inset-0 z-50 ${present ? "" : "pointer-events-none"}`} role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.45 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} className="absolute inset-0 bg-ink" />
      <div style={frame} className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+20px)] bottom-0 mx-auto max-w-lg">
        <motion.div layoutId={`composer-${from}`} initial={calm ? false : { backgroundColor: originColor(from) }} animate={{ backgroundColor: "#ffffff" }} transition={spring}
          style={{ borderRadius: 32 }} data-morph className="absolute inset-x-0 top-0 -bottom-8 overflow-hidden">
          <motion.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.12, duration: 0.2 } }} exit={{ opacity: 0, transition: { duration: 0.08 } }} className="relative h-[calc(100%-32px)]">{children}</motion.div>
        </motion.div>
      </div>
    </div>
  )
}

/** Nombre de lo que se agrega. Crece con el texto: también sirve para contarle algo largo a la IA. */
export function NameField({ value, onChange, label, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; label: string; placeholder: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  return (
    <textarea ref={ref} rows={1} autoFocus={autoFocus} value={value} maxLength={200} aria-label={label} placeholder={placeholder} enterKeyHint="done"
      onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur() } }}
      className="block w-full resize-none overflow-hidden bg-transparent py-1 text-[26px]! leading-tight font-bold tracking-tight outline-none placeholder:text-mute" />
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
