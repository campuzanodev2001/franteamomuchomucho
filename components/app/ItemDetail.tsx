"use client"

import { motion, useIsPresent } from "framer-motion"
import { ExternalLink, Pencil, Trash2, X } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { deleteItem, itemImages, itemPrice, saveLinks, setBoughtBy } from "@/lib/firestore/lists"
import type { Person } from "@/lib/hooks/useCoupleData"
import type { ListItem, ListName } from "@/lib/types"
import { previewLink } from "@/lib/previewLink"
import { formatPrice } from "@/lib/utils"
import { Collage, Photo, Shape } from "./shapes"
import { useReturnFocus } from "./Sheet"
import { Pill } from "./ui"

export function ItemDetail({ item, list, origin, inert, coupleId, me, onClose, onEdit }: {
  item: ListItem; list: ListName; origin: "home" | "list"; inert: boolean; coupleId: string; me: Person; onClose: () => void; onEdit: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const present = useIsPresent()
  useReturnFocus()
  const mine = list === "shopping" || item.addedBy === me.uid
  const canBuy = list === "shopping" || !mine
  const price = itemPrice(item)
  const label = list === "shopping" ? (item.boughtBy ? "Comprado" : "Marcar como comprado") : item.boughtBy ? "Se lo regalás vos" : "Se lo regalo yo"

  // Los links guardados antes no tienen nombre: se completa una sola vez, al abrirlos.
  useEffect(() => {
    if (!item.links.some((l) => l.title === undefined)) return
    let live = true
    Promise.all(item.links.map(async (l) => {
      if (l.title !== undefined) return l
      const found = await previewLink(l.url).catch(() => null)
      return found ? { ...l, title: found.title ?? null, price: l.price ?? found.price, image: l.image ?? found.image } : l
    })).then((links) => { if (live && links.some((l, i) => l !== item.links[i])) return saveLinks(coupleId, list, item.id, links) }).catch(() => {})
    return () => { live = false }
  }, [coupleId, list, item.id, item.links])

  async function run(action: () => Promise<void>, close = false) {
    try { await action(); if (close) onClose() } catch { toast.error("No se pudo guardar el cambio") }
  }

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={item.name} inert={inert || !present} className={`fixed inset-0 z-40 overflow-y-auto overscroll-contain ${present ? "" : "pointer-events-none"}`}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} className="fixed inset-0 bg-white" />
      <div className="relative mx-auto max-w-lg overflow-x-clip pb-[calc(env(safe-area-inset-bottom)+40px)]">
        <Collage urls={itemImages(item)} layoutId={`item-${origin}-${item.id}`} radius={0} />
        {/* El texto entra cuando la foto ya pasó por ahí. */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.1, duration: 0.18 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
          <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+12px)] flex justify-between">
            <button onClick={onClose} aria-label="Cerrar" autoFocus data-press="icon" className="grid size-12 place-items-center rounded-full bg-white"><X /></button>
            {mine && <button onClick={onEdit} aria-label="Editar" data-press="icon" className="grid size-12 place-items-center rounded-full bg-white"><Pencil size={20} /></button>}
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
                <a key={l.url} href={l.url} target="_blank" rel="noreferrer" data-press="card" className="flex items-center gap-3 rounded-[28px] bg-soft p-2 pr-5">
                  <span className="w-20 shrink-0"><Photo key={l.image} url={l.image} radius={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 leading-snug font-semibold break-words">{l.title || l.store}</span>
                    <span className="block text-sm text-mute">{[l.title && l.store, l.price !== null ? <b key="p" className="text-ink">{formatPrice(l.price)}</b> : "Sin precio"].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && " · "}{x}</span>)}</span>
                  </span>
                  <ExternalLink size={18} className="shrink-0 text-brand" aria-hidden="true" />
                </a>
              ))}
            </div>

            {mine && (confirming ? (
              <div className="mt-10 rounded-[28px] bg-soft p-5">
                <p className="font-semibold">¿Eliminarlo de la lista?</p>
                <div className="mt-4 flex gap-3">
                  <Pill tone="danger" className="flex-1" onClick={() => run(() => deleteItem(coupleId, list, item.id), true)}>Eliminar</Pill>
                  <Pill tone="soft" className="flex-1 bg-white!" onClick={() => setConfirming(false)}>Conservar</Pill>
                </div>
              </div>
            ) : <button onClick={() => setConfirming(true)} className="mt-10 flex min-h-12 w-full items-center justify-center gap-2 font-semibold text-error"><Trash2 size={18} /> Eliminar</button>)}
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
