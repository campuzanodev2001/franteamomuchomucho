export interface Preview { title: string | null; image: string | null; price: number | null; store: string }

type Json = Record<string, unknown>

/** Deja texto plano: también los acentos que algunas tiendas mandan como código. */
export const decode = (s: string) => s.replace(/&#(x?)([\da-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").trim()

function meta(html: string, ...names: string[]): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? []
  for (const name of names) {
    const tag = tags.find((t) => new RegExp(`(?:property|name|itemprop)=["']${name}["']`, "i").test(t))
    const content = tag?.match(/content=(?:"([^"]*)"|'([^']*)')/i)
    if (content) return decode(content[1] ?? content[2])
  }
  return null
}

/** Entiende "1.299,00 €", "1,299.00" y 1299. */
export function parsePrice(value: unknown): number | null {
  if (typeof value === "number") return value > 0 ? value : null
  if (typeof value !== "string") return null
  let s = value.replace(/[^\d.,]/g, "")
  const decimal = s.match(/[.,](\d{1,2})$/)
  const whole = (decimal ? s.slice(0, -decimal[0].length) : s).replace(/[.,]/g, "")
  s = decimal ? `${whole}.${decimal[1]}` : whole
  const n = Number(s)
  return s && n > 0 ? n : null
}

function products(html: string): Json[] {
  const found: Json[] = []
  const walk = (x: unknown) => {
    if (Array.isArray(x)) return x.forEach(walk)
    if (!x || typeof x !== "object") return
    const node = x as Json
    if ([node["@type"]].flat().some((t) => t === "Product" || t === "ProductGroup")) found.push(node)
    Object.values(node).forEach(walk)
  }
  for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1])) } catch { /* bloque mal formado: seguimos con el resto */ }
  }
  return found
}

function offerPrice(product: Json): number | null {
  const variant = [product.hasVariant].flat()[0] as Json | undefined
  for (const offer of [product.offers ?? variant?.offers].flat() as (Json | undefined)[]) {
    if (!offer) continue
    const spec = [offer.priceSpecification].flat()[0] as Json | undefined
    const price = parsePrice(offer.price) ?? parsePrice(offer.lowPrice) ?? parsePrice(spec?.price)
    if (price) return price
  }
  return null
}

function firstImage(x: unknown): string | null {
  const image = [x].flat(2)[0]
  if (typeof image === "string") return image
  return image && typeof image === "object" ? firstImage((image as Json).url ?? (image as Json).contentUrl) : null
}

export function storeName(url: string): string {
  const parts = new URL(url).hostname.replace(/^(www|shop|m|es)\./, "").split(".")
  const name = parts[0]
  return name[0].toUpperCase() + name.slice(1)
}

/** Productos con precio, foto y link propio: sirve para páginas de categoría. */
export function listProducts(html: string, url: string): (Preview & { url: string })[] {
  return products(html).flatMap((p) => {
    const price = offerPrice(p)
    const image = firstImage(p.image)
    const link = p.url ?? ([p.offers].flat()[0] as Json | undefined)?.url
    if (!price || !image || typeof p.name !== "string" || typeof link !== "string") return []
    try {
      return [{ title: decode(p.name), price, image: new URL(image, url).href, url: new URL(link, url).href, store: storeName(url) }]
    } catch { return [] }
  })
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find(Boolean) ?? ""

/** Fotos de una página, con la de portada primero. Descarta lo que por el nombre no es una foto. */
export function listImages(html: string, url: string): { url: string; alt: string }[] {
  const found = new Map<string, { url: string; alt: string }>()
  const add = (raw: string | null | undefined, alt = "") => {
    if (!raw || raw.startsWith("data:")) return
    try {
      const at = new URL(decode(raw), url)
      if (!/^https?:$/.test(at.protocol) || /\.(svg|gif|ico|mp4|webm|mov)$|logo|icon|sprite|avatar|flag|placeholder|pixel|payment|cookie/i.test(at.pathname)) return
      // La misma foto suele estar en varios tamaños.
      const same = at.pathname.replace(/-\d+x\d+(?=\.\w+$)/, "")
      if (!found.has(same)) found.set(same, { url: at.href, alt: decode(alt) })
    } catch { /* dirección inválida */ }
  }
  add(meta(html, "og:image", "twitter:image"))
  for (const p of products(html)) add(firstImage(p.image))
  for (const [tag] of html.matchAll(/<(?:img|source)\b[^>]*>/gi)) {
    if (Number(attr(tag, "width")) > 0 && Number(attr(tag, "width")) < 300) continue
    const set = attr(tag, "data-srcset") || attr(tag, "srcset")
    const widest = set.split(/,\s+/).map((s) => s.trim().split(/\s+/)).sort((a, b) => parseFloat(b[1] ?? "0") - parseFloat(a[1] ?? "0"))[0]?.[0]
    add(widest || attr(tag, "data-src") || attr(tag, "data-lazy-src") || attr(tag, "src"), attr(tag, "alt"))
  }
  for (const m of html.matchAll(/background(?:-image)?:\s*url\((?:&quot;|["'])?([^"')&]+)/gi)) add(m[1])
  return [...found.values()].slice(0, 40)
}

/** Último recurso: el título de la pestaña, sin el nombre de la tienda que suele ir al final. */
function pageTitle(html: string): string | null {
  const raw = html.match(/<title[^>]*>([^<]+)/i)?.[1]
  return raw ? decode(raw).split(/\s[|–—-]\s|\s:\s/)[0].trim() || null : null
}

export function parsePreview(html: string, url: string): Preview {
  const product = products(html)[0]
  const image = firstImage(product?.image) ?? meta(html, "og:image", "twitter:image")
  let absolute: string | null = null
  try { absolute = image ? new URL(image, url).href : null } catch { /* imagen inválida */ }
  return {
    title: (typeof product?.name === "string" ? decode(product.name) : null) ?? meta(html, "og:title") ?? pageTitle(html),
    image: absolute,
    price: (product && offerPrice(product)) ?? parsePrice(meta(html, "product:price:amount", "og:price:amount", "price")),
    store: storeName(url),
  }
}
