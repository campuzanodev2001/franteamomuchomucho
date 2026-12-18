"use client"

import { motion } from "framer-motion"
import { ExternalLink, Pencil, Trash2, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { deleteItem, itemImage, itemPrice, setBoughtBy } from "@/lib/firestore/lists"
import type { Person } from "@/lib/hooks/useCoupleData"
import type { ListItem, ListName } from "@/lib/types"
import { formatPrice } from "@/lib/utils"
import { Photo, Shape } from "./shapes"
import { Pill } from "./ui"

export function ItemDetail({ item, list, origin, coupleId, me, onClose, onEdit }: {
  item: ListItem; list: ListName; origin: "home" | "list"; coupleId: string; me: Person; onClose: () => void; onEdit: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const mine = list === "shopping" || item.addedBy === me.uid
  const canBuy = list === "shopping" || !mine
  const price = itemPrice(item)
  const label = list === "shopping" ? (item.boughtBy ? "Comprado" : "Marcar como comprado") : item.boughtBy ? "Se lo regalás vos" : "Se lo regalo yo"

  async function run(action: () => Promise<void>, close = false) {
    try { await action(); if (close) onClose() } catch { toast.error("No se pudo guardar el cambio") }
  }

  return (
    <motion.div layoutScroll role="dialog" aria-modal="true" aria-label={item.name} className="fixed inset-0 z-40 overflow-y-auto overscroll-contain">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="fixed inset-0 bg-white" />
      <div className="relative mx-auto max-w-lg overflow-x-clip pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <Photo key={itemImage(item)} url={itemImage(item)} layoutId={`item-${origin}-${item.id}`} radius={0} />
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+12px)] flex justify-between">
            <button onClick={onClose} aria-label="Cerrar" autoFocus className="grid size-12 place-items-center rounded-full bg-white"><X /></button>
            {mine && <button onClick={onEdit} aria-label="Editar" className="grid size-12 place-items-center rounded-full bg-white"><Pencil size={20} /></button>}
          </div>
          <div className="px-5 pt-5">
            <h1 className="text-[32px] leading-[1.08] font-bold tracking-tight text-balance break-words">{item.name}</h1>
            {price !== null && <p className="mt-2 text-xl text-mute">{item.links.filter((l) => l.price !== null).length > 1 ? "Desde " : ""}{formatPrice(price)}</p>}

            {canBuy && (
              <>
                <Pill tone={item.boughtBy ? "tint" : "brand"} className="mt-6 min-h-14 w-full" aria-pressed={!!item.boughtBy}
                  onClick={() => run(() => setBoughtBy(coupleId, list, item.id, item.boughtBy ? null : me.uid))}>
                  <Shape lived={!!item.boughtBy} size={22} fill={item.boughtBy ? "#5b2be0" : "#ffffff"} /> {label}
                </Pill>
                {list === "wishlist" && <p className="mt-2 text-center text-sm text-mute">En la app no le va a aparecer.</p>}
              </>
            )}

            <div className="mt-6 space-y-2">
              {item.links.map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="flex min-h-14 items-center gap-3 rounded-[20px] bg-soft px-5">
                  <span className="flex-1 truncate font-semibold">{l.store}</span>
                  {l.price !== null && <span className="text-mute">{formatPrice(l.price)}</span>}
                  <ExternalLink size={18} className="shrink-0 text-brand" />
                </a>
              ))}
            </div>

            {mine && (confirming ? (
              <div className="mt-10 rounded-[28px] bg-soft p-5">
                <p className="font-semibold">¿Eliminarlo de la lista?</p>
                <div className="mt-4 flex gap-3">
                  <Pill tone="ink" className="flex-1" onClick={() => run(() => deleteItem(coupleId, list, item.id), true)}>Eliminar</Pill>
                  <Pill tone="tint" className="flex-1" onClick={() => setConfirming(false)}>Conservar</Pill>
                </div>
              </div>
            ) : <button onClick={() => setConfirming(true)} className="mt-10 flex min-h-12 w-full items-center justify-center gap-2 text-mute"><Trash2 size={18} /> Eliminar</button>)}
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
