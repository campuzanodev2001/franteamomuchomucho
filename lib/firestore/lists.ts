import { collection, deleteField, doc, onSnapshot, setDoc, updateDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { About, CountdownConfig, ItemLink, ListItem, ListName } from "@/lib/types"

const configDoc = (coupleId: string, id: string) => doc(db, "couples", coupleId, "config", id)

export interface CoupleConfig {
  since: string | null
  countdown: CountdownConfig | null
  about: Record<string, Partial<About>>
  wishlist: ListItem[]
  shopping: ListItem[]
}

const toItems = (data?: { items?: Record<string, ListItem> }) =>
  Object.values(data?.items ?? {}).sort((a, b) => b.createdAt - a.createdAt)

export function subscribeConfig(coupleId: string, onData: (c: CoupleConfig) => void, onError: (e: Error) => void) {
  return onSnapshot(collection(db, "couples", coupleId, "config"), (snap) => {
    const docs = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]))
    onData({
      since: (docs.relationship?.since as string | undefined) ?? null,
      countdown: (docs.countdown as CountdownConfig | undefined) ?? null,
      about: (docs.about as Record<string, Partial<About>> | undefined) ?? {},
      wishlist: toItems(docs.wishlist),
      shopping: toItems(docs.shopping),
    })
  }, onError)
}

export const setSince = (coupleId: string, since: string) =>
  setDoc(configDoc(coupleId, "relationship"), { since }, { merge: true })

export const saveAbout = (coupleId: string, uid: string, patch: Partial<About>) =>
  setDoc(configDoc(coupleId, "about"), { [uid]: patch }, { merge: true })

export const saveItem = (coupleId: string, list: ListName, item: ListItem) =>
  setDoc(configDoc(coupleId, list), { items: { [item.id]: item } }, { merge: true })

export const setBoughtBy = (coupleId: string, list: ListName, id: string, uid: string | null) =>
  updateDoc(configDoc(coupleId, list), { [`items.${id}.boughtBy`]: uid })

/** Sólo los links: no pisa lo que la otra persona cambie del artículo. */
export const saveLinks = (coupleId: string, list: ListName, id: string, links: ItemLink[]) =>
  updateDoc(configDoc(coupleId, list), { [`items.${id}.links`]: links })

export const deleteItem = (coupleId: string, list: ListName, id: string) =>
  updateDoc(configDoc(coupleId, list), { [`items.${id}`]: deleteField() })

/** El precio de un artículo es el más barato de sus links; si no hay, el puesto a mano. */
export function itemPrice(item: Pick<ListItem, "links" | "price">): number | null {
  const prices = item.links.map((l) => l.price).filter((p): p is number => p !== null)
  return prices.length ? Math.min(...prices) : item.price
}

export const itemImage = (item: Pick<ListItem, "links" | "photo">) => itemImages(item)[0] ?? null

/** Portada: la foto propia o, si no hay, hasta cuatro de las tiendas. */
export function itemImages(item: Pick<ListItem, "links" | "photo">): string[] {
  if (item.photo) return [item.photo]
  return [...new Set(item.links.flatMap((l) => l.image ?? []))].slice(0, 4)
}
