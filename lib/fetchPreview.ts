import { decode, listImages, listProducts, parsePreview, parsePrice, storeName, type Preview } from "@/lib/linkPreview"

export const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)",
  "Accept-Language": "es-ES,es;q=0.9",
  Accept: "text/html",
}

export interface FetchedPreview extends Preview { url: string; blocked: boolean; products: ReturnType<typeof listProducts>; images: ReturnType<typeof listImages> }

/** Amazon no publica datos estructurados: precio y foto salen de la ficha. */
function amazon(html: string): Partial<Preview> {
  const image = html.match(/data-old-hires="(https:[^"]+)"/)?.[1] ?? html.match(/id="landingImage"[^>]*src="(https:[^"]+)"/)?.[1]
  const box = html.slice(Math.max(0, html.indexOf('id="corePrice')))
  const title = html.match(/id="productTitle"[^>]*>\s*([^<]+)/)?.[1]
  return { title: title ? decode(title) : null, image: image ?? null, price: parsePrice(box.match(/a-offscreen">\s*([^<]*\d[^<]*)</)?.[1]) }
}

/** Nunca falla por culpa de la tienda: si bloquea, devuelve lo que se sabe. */
export async function fetchPreview(link: string, ms = 12_000): Promise<FetchedPreview> {
  const unknown = { title: null, image: null, price: null, store: storeName(link), url: link, blocked: true, products: [], images: [] }
  try {
    const res = await fetch(link, { headers: HEADERS, signal: AbortSignal.timeout(ms) })
    if (!res.ok) return { ...unknown, url: res.url || link }
    const html = await res.text()
    const found = parsePreview(html, res.url)
    const extra = /(^|\.)amazon\./.test(new URL(res.url).hostname) ? amazon(html) : {}
    return {
      ...found,
      title: extra.title ?? found.title,
      image: extra.image ?? found.image,
      price: found.price ?? extra.price ?? null,
      url: res.url,
      blocked: false,
      products: listProducts(html, res.url),
      images: listImages(html, res.url),
    }
  } catch {
    return unknown
  }
}
