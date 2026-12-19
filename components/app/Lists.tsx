"use client"

import { AnimatePresence, motion } from "framer-motion"
import { useState } from "react"
import { toast } from "sonner"
import { itemImages, itemPrice, setBoughtBy } from "@/lib/firestore/lists"
import type { CoupleData } from "@/lib/hooks/useCoupleData"
import type { About, ListItem } from "@/lib/types"
import { formatPrice } from "@/lib/utils"
import { Collage, Shape, spring } from "./shapes"
import { AskSouly } from "./SoulyOrb"
import { Cta, Empty, Segmented } from "./ui"

export function Wishlist({ data, open, add, onSouly }: { data: CoupleData; open: (id: string) => void; add: (from: string) => void; onSouly: (from: string) => void }) {
  const { me, partner, config } = data
  const [whose, setWhose] = useState<"me" | "partner">("me")
  const owner = whose === "me" ? me : partner
  const items = (config?.wishlist ?? []).filter((i) => i.addedBy === owner?.uid)

  return (
    <>
      <h1 className="mb-5 pt-3 text-[38px] leading-none font-bold tracking-tight">Wishlist</h1>
      {partner && <Segmented id="wish-tab" value={whose} onChange={setWhose} options={[{ value: "me", label: "La mía" }, { value: "partner", label: `De ${partner.name}` }]} />}
      {whose === "partner" && <Sizes about={config?.about[partner?.uid ?? ""]} />}
      {whose === "me" && <Cta id="wishlist" onClick={add} className="mt-4">Agregar un deseo</Cta>}
      <AskSouly id="wishlist" onClick={onSouly} className="mt-3" />
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((i) => {
            const price = itemPrice(i)
            return (
              <motion.button layout="position" key={i.id} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }}
                transition={spring} onClick={() => open(i.id)} data-press="card" className="block w-full rounded-[32px] bg-soft p-2 text-left">
                <Collage urls={itemImages(i)} layoutId={`item-list-${i.id}`} radius={24} />
                <span className="flex items-baseline justify-between gap-3 px-3 pt-3 pb-2">
                  <span className="line-clamp-2 text-[17px] leading-snug font-semibold break-words">{i.name}</span>
                  {price !== null && <span className="shrink-0 text-mute">{formatPrice(price)}</span>}
                </span>
                {/* Quien lo pidió nunca ve esto. */}
                {whose === "partner" && i.boughtBy && <span className="block px-3 pb-2 text-sm font-semibold text-brand">Ya se lo regalás vos</span>}
              </motion.button>
            )
          })}
        </AnimatePresence>
      </div>
      {!items.length && (whose === "me"
        ? <Empty>Poné lo que te gustaría que te regalen, con el link de dónde comprarlo.</Empty>
        : <Empty>{partner?.name} todavía no agregó nada.</Empty>)}
    </>
  )
}

/** Talles y gustos que la otra persona cargó en sus ajustes. */
function Sizes({ about }: { about?: Partial<About> }) {
  const sizes = [about?.clothes && `Ropa ${about.clothes}`, about?.shoes && `Calzado ${about.shoes}`, about?.ring && `Anillo ${about.ring}`].filter(Boolean)
  if (!sizes.length && !about?.likes) return null
  return (
    <div className="mt-4 rounded-[24px] bg-tint p-4">
      {sizes.length > 0 && <p className="font-semibold">{sizes.join(" · ")}</p>}
      {about?.likes && <p className="text-pretty text-mute">{about.likes}</p>}
    </div>
  )
}

export function Shopping({ data, coupleId, open, add, onSouly }: { data: CoupleData; coupleId: string; open: (id: string) => void; add: (from: string) => void; onSouly: (from: string) => void }) {
  const items = data.config?.shopping ?? []
  const pending = items.filter((i) => !i.boughtBy)
  const bought = items.filter((i) => i.boughtBy)
  const total = pending.reduce((sum, i) => sum + (itemPrice(i) ?? 0), 0)
  const row = (i: ListItem) => <ShoppingRow key={i.id} item={i} coupleId={coupleId} uid={data.me?.uid ?? ""} origin="list" onOpen={() => open(i.id)} />

  return (
    <>
      <div className="mb-5 flex items-end justify-between pt-3">
        <h1 className="text-[38px] leading-none font-bold tracking-tight">Compras</h1>
        {total > 0 && <p className="text-mute">Total <span className="font-bold text-ink">{formatPrice(total)}</span></p>}
      </div>
      <Cta id="shopping" onClick={add}>Agregar a la lista</Cta>
      <AskSouly id="compras" onClick={onSouly} className="mt-3 mb-4" />
      {pending.map(row)}
      {!pending.length && <Empty>{bought.length ? "No queda nada por comprar." : "Anoten acá lo que quieren comprar entre los dos."}</Empty>}
      {bought.length > 0 && <><h2 className="mt-10 mb-2 text-[22px] font-bold tracking-tight">Comprado</h2>{bought.map(row)}</>}
    </>
  )
}

export function ShoppingRow({ item, coupleId, uid, origin, onOpen }: {
  item: ListItem; coupleId: string; uid: string; origin: "home" | "list"; onOpen: () => void
}) {
  const [target, setTarget] = useState<boolean | null>(null)
  const bought = target ?? !!item.boughtBy
  const price = itemPrice(item)

  function toggle() {
    const next = !bought
    setTarget(next)
    // Deja ver cómo el círculo se vuelve corazón antes de que la fila cambie de lugar.
    setTimeout(() => setBoughtBy(coupleId, "shopping", item.id, next ? uid : null)
      .catch(() => toast.error("No se pudo guardar"))
      .finally(() => setTarget(null)), 450)
  }

  return (
    <motion.div layout="position" transition={spring} className="flex items-center gap-2 border-b border-line py-2 last:border-0">
      <button onClick={toggle} disabled={target !== null} role="checkbox" aria-checked={bought} aria-label={`Comprado: ${item.name}`} data-press="icon" className="-ml-2 grid size-12 shrink-0 place-items-center">
        <Shape lived={bought} size={30} fill={bought ? "#5b2be0" : "#ffffff"} stroke="#5b2be0" />
      </button>
      <button onClick={onOpen} data-press="card" className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left">
        <span className={`min-w-0 flex-1 truncate font-semibold ${bought ? "text-mute line-through" : ""}`}>{item.name}</span>
        {price !== null && <span className="text-mute">{formatPrice(price)}</span>}
        {itemImages(item).length > 0 && <span className="w-14 shrink-0"><Collage urls={itemImages(item)} layoutId={`item-${origin}-${item.id}`} radius={16} /></span>}
      </button>
    </motion.div>
  )
}
