import type { ItemLink } from "@/lib/types"

/** Nombre, precio y foto de un link de compra. */
export async function previewLink(url: string): Promise<ItemLink> {
  const res = await fetch("/api/link-preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) })
  if (!res.ok) throw new Error()
  const { store, price, image, title } = await res.json()
  return { url, store, price, image, title: title ?? null }
}
