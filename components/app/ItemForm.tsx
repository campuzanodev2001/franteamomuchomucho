"use client"

import { Plus, X } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { uploadHeroPhoto } from "@/lib/firestore/gallery"
import { itemImage, saveItem } from "@/lib/firestore/lists"
import { parsePrice } from "@/lib/linkPreview"
import type { About, ItemLink, ListItem, ListName, ProductPick } from "@/lib/types"
import { formatPrice } from "@/lib/utils"
import { Assistant, ProductCard } from "./Assistant"
import { PhotoField } from "./PhotoField"
import { Photo } from "./shapes"
import { field, Label, Sheet } from "./Sheet"

/** Saca el link aunque venga dentro del texto que arma "Compartir" de una tienda. */
function findUrl(text: string): string | null {
  const raw = text.match(/https?:\/\/\S+/)?.[0] ?? (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text.trim()) ? `https://${text.trim()}` : null)
  try { return raw ? new URL(raw).href : null } catch { return null }
}

/** `crypto.randomUUID` no existe al entrar por http desde otro dispositivo. */
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, "0")).join("")

async function preview(url: string): Promise<ItemLink> {
  const res = await fetch("/api/link-preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) })
  if (!res.ok) throw new Error()
  const { store, price, image } = await res.json()
  return { url, store, price, image }
}

export function ItemForm({ list, item, coupleId, uid, about, onClose }: {
  list: ListName; item?: ListItem; coupleId: string; uid: string; about?: Partial<About>; onClose: () => void
}) {
  const [name, setName] = useState(item?.name ?? "")
  const [links, setLinks] = useState<ItemLink[]>(item?.links ?? [])
  const [draft, setDraft] = useState("")
  const [price, setPrice] = useState(item?.price?.toString().replace(".", ",") ?? "")
  const [photo, setPhoto] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState<string[]>([])
  const pending = useRef(new Map<string, Promise<ItemLink>>())

  function addLink(text: string): ItemLink[] {
    const url = findUrl(text)
    if (!url) { setDraft(text); return links }
    setDraft("")
    if (links.some((l) => l.url === url)) return links
    const next = [...links, { url, store: new URL(url).hostname.replace(/^www\./, ""), price: null, image: null }]
    setLinks(next)
    setWaiting((w) => [...w, url])
    const job = preview(url)
    pending.current.set(url, job)
    job.then((found) => setLinks((all) => all.map((l) => (l.url === url ? found : l))))
      .catch(() => {})
      .finally(() => { pending.current.delete(url); setWaiting((w) => w.filter((u) => u !== url)) })
    return next
  }

  function toggle(pick: ProductPick, asked: string, short: string) {
    if (links.some((l) => l.url === pick.url)) return setLinks(links.filter((l) => l.url !== pick.url))
    setLinks([...links, { url: pick.url, store: pick.store, price: pick.price, image: pick.image }])
    // El pedido escrito pasa a ser un nombre corto, salvo que ya lo hayan cambiado.
    if (name.trim() === asked) setName(links.length ? short : pick.name)
  }

  async function save() {
    setBusy(true)
    const current = addLink(draft)
    const base: ListItem = {
      id: item?.id ?? newId(), name: name.trim(), links: current, price: parsePrice(price), photo: item?.photo ?? null,
      addedBy: item?.addedBy ?? uid, createdAt: item?.createdAt ?? Date.now(), boughtBy: item?.boughtBy ?? null,
    }
    try {
      await saveItem(coupleId, list, base)
    } catch {
      toast.error("No se pudo guardar. Probá de nuevo.")
      return setBusy(false)
    }
    onClose()
    // Lo que falte de las tiendas y la foto se completan con la hoja ya cerrada.
    if (!pending.current.size && !photo) return
    try {
      const full = await Promise.all(current.map((l) => pending.current.get(l.url)?.catch(() => l) ?? l))
      const url = photo ? await uploadHeroPhoto(coupleId, base.id, photo) : base.photo
      await saveItem(coupleId, list, { ...base, links: full, photo: url })
    } catch { toast.error("Quedó guardado, pero la foto no subió") }
  }

  const found = links.some((l) => l.price !== null)
  return (
    <Sheet title={item ? "Editar" : list === "wishlist" ? "Nuevo deseo" : "Nueva compra"} onClose={onClose} onSave={save}
      disabled={busy || !name.trim() || (!!draft.trim() && !findUrl(draft))}>
      <input autoFocus={!item} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Nombre" enterKeyHint="done"
        placeholder={list === "wishlist" ? "¿Qué te gustaría?" : "¿Qué hay que comprar?"}
        className="w-full bg-transparent py-1 text-[26px]! font-bold tracking-tight outline-none placeholder:text-mute/60" />

      <Assistant<ProductPick> kind={list} request={name} about={about} label="Buscar opciones con IA" busy="Buscando en tiendas"
        layout="grid grid-cols-2 gap-x-3 gap-y-5">
        {(pick, asked, short) => <ProductCard key={pick.url} pick={pick} chosen={links.some((l) => l.url === pick.url)} onToggle={() => toggle(pick, asked, short)} />}
      </Assistant>

      <div>
        <p className="mb-2 font-semibold">Dónde comprarlo</p>
        <ul className="space-y-2">
          {links.map((l) => (
            <li key={l.url} className="flex items-center gap-3 rounded-[20px] bg-soft p-2">
              <span className="w-12 shrink-0"><Photo key={l.image} url={l.image} radius={14} /></span>
              <span className="min-w-0 flex-1" aria-live="polite">
                <span className="block truncate font-semibold">{l.store}</span>
                <span className="text-sm text-mute">{waiting.includes(l.url) ? "Buscando precio y foto…" : l.price !== null ? formatPrice(l.price) : "La tienda no muestra el precio"}</span>
              </span>
              <button type="button" onClick={() => setLinks(links.filter((x) => x.url !== l.url))} aria-label={`Quitar ${l.store}`} className="grid size-11 place-items-center text-mute"><X size={18} /></button>
            </li>
          ))}
        </ul>
        <div className={`relative ${links.length ? "mt-2" : ""}`}>
          <input value={draft} inputMode="url" autoCapitalize="none" autoCorrect="off" aria-label="Link de compra"
            placeholder={links.length ? "Pegar otro link" : "Pegar un link"}
            onChange={(e) => setDraft(e.target.value)}
            onPaste={(e) => { const text = e.clipboardData.getData("text"); if (findUrl(text)) { e.preventDefault(); addLink(text) } }}
            onBlur={() => draft && addLink(draft)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(draft) } }} className={`${field} pr-13`} />
          {findUrl(draft) && <button type="button" onClick={() => addLink(draft)} aria-label="Agregar link" className="absolute inset-y-1 right-1 grid w-11 place-items-center text-brand"><Plus /></button>}
        </div>
        {draft.trim() && !findUrl(draft) && <p className="mt-2 text-sm text-error">Eso no parece un link.</p>}
      </div>

      {!found && <Label text="Precio en euros (opcional)"><input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0,00" className={field} /></Label>}
      <PhotoField current={itemImage({ links, photo: item?.photo ?? null })} onFile={setPhoto} />
    </Sheet>
  )
}
