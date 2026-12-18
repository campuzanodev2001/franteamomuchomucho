"use client"

import { motion } from "framer-motion"
import { CalendarHeart, Gift, House, Plus, ShoppingBag } from "lucide-react"
import type { View } from "./Plans"
import { useContext } from "react"
import { quick, spring } from "./shapes"
import { Origin } from "./Sheet"

const tabs = [
  { view: "inicio", label: "Inicio", Icon: House },
  { view: "planes", label: "Planes", Icon: CalendarHeart },
  { view: "wishlist", label: "Wishlist", Icon: Gift },
  { view: "compras", label: "Compras", Icon: ShoppingBag },
] as const

export function Nav({ view, go, onAdd, inert }: { inert: boolean; view: View; go: (v: View) => void; onAdd: () => void }) {
  const composing = useContext(Origin) === "nav"
  const tab = ({ view: v, label, Icon }: (typeof tabs)[number]) => (
    <button key={v} data-press="icon" onClick={() => go(v)} aria-current={view === v ? "page" : undefined}
      className={`relative flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${view === v ? "text-brand" : "text-mute"}`}>
      {view === v && <motion.span layoutId="nav-mark" transition={quick} style={{ borderRadius: 18 }} className="absolute inset-x-1 inset-y-0 bg-tint" />}
      <Icon size={22} className="relative" aria-hidden="true" /><span className="relative">{label}</span>
    </button>
  )
  const what = view === "wishlist" ? "deseo" : view === "compras" ? "compra" : "plan"
  return (
    <nav aria-label="Secciones" inert={inert} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-lg items-center px-2 py-1.5">
        {tabs.slice(0, 2).map(tab)}
        <button onClick={onAdd} data-press="icon" aria-label={`Agregar ${what}`} className="relative z-10 mx-2 grid size-14 shrink-0 place-items-center text-white">
          {!composing && <motion.span layoutId="composer-nav" transition={spring} style={{ borderRadius: 28, backgroundColor: "#5b2be0" }} className="absolute inset-0" />}
          <Plus size={28} className="relative" aria-hidden="true" />
        </button>
        {tabs.slice(2).map(tab)}
      </div>
    </nav>
  )
}
