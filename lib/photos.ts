const cache = new Map<string, string[]>()
/** Wikimedia pide esperar cuando recibe muchas consultas: hasta entonces no se le pide nada. */
let pausedUntil = 0
export const photosPaused = () => Date.now() < pausedUntil

async function ask(url: string, ms: number): Promise<Response> {
  if (photosPaused()) throw new Error("en pausa")
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(ms) })
  if (res.status === 429) pausedUntil = Date.now() + (Number(res.headers.get("retry-after")) || 30) * 1000
  if (!res.ok) throw new Error(`${new URL(url).hostname}: ${res.status}`)
  return res
}

const HEADERS = { "User-Agent": "LinkPreview/1.0" }
const NOT_PHOTO = /logo|icon|flag|map|coat.of.arms|diagram|signature|\bplan\b|chart|poster|stamp/i

interface Article { title: string; pageimage?: string; images?: { title: string }[] }
interface Info { title: string; imageinfo?: { thumburl?: string; width: number; height: number }[] }
interface Wiki<P> { query?: { pages?: P[]; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } }

async function wiki<P>(params: Record<string, string>): Promise<Wiki<P>["query"]> {
  const q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params })
  return ((await (await ask(`https://en.wikipedia.org/w/api.php?${q}`, 6_000)).json()) as Wiki<P>).query
}

/** Fotos de varios artículos de Wikipedia en dos consultas, sin pasar por el buscador. */
export async function articlePhotos(titles: string[]): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>()
  const all = [...new Set(titles.map((t) => t.replace(/[|#<>[\]{}]/g, " ").trim()).filter(Boolean))].slice(0, 10)
  for (const t of all) if (cache.has(`articulo:${t}`)) result.set(t, cache.get(`articulo:${t}`)!)
  const wanted = all.filter((t) => !result.has(t))
  if (!wanted.length) return result
  try {
    const found = await wiki<Article>({ titles: wanted.join("|"), redirects: "1", prop: "images|pageimages", piprop: "name", pilimit: "50", imlimit: "500" })
    const files = new Map((found?.pages ?? []).map((p) => {
      const own = [p.pageimage && `File:${p.pageimage.replace(/_/g, " ")}`, ...(p.images ?? []).map((i) => i.title)]
      return [p.title, [...new Set(own)].filter((f): f is string => !!f && /\.jpe?g$/i.test(f) && !NOT_PHOTO.test(f)).slice(0, Math.floor(50 / wanted.length))]
    }))
    const names = [...new Set([...files.values()].flat())].slice(0, 50)
    if (!names.length) return result
    const info = await wiki<Info>({ titles: names.join("|"), prop: "imageinfo", iiprop: "url|size", iiurlwidth: "960" })
    const urls = new Map((info?.pages ?? []).flatMap((p) => { const i = p.imageinfo?.[0]; return i?.thumburl && i.width >= 800 && i.width / i.height < 2.6 ? [[p.title, i.thumburl] as const] : [] }))
    for (const title of wanted) {
      const normal = found?.normalized?.find((n) => n.from === title)?.to ?? title
      const final = found?.redirects?.find((r) => r.from === normal)?.to ?? normal
      const photos = (files.get(final) ?? []).flatMap((f) => urls.get(f) ?? [])
      result.set(title, photos)
      cache.set(`articulo:${title}`, photos)
    }
  } catch (e) {
    console.warn("[photos]", (e as Error).message)
  }
  return result
}

/** Banco de fotos libres. Se le pide de a una por vez y se respetan sus pausas. */
let queue: Promise<unknown> = Promise.resolve()

interface Page { index: number; imageinfo?: { thumburl?: string }[] }

async function search(query: string): Promise<string[]> {
  const known = cache.get(query)
  if (known) return known
  try {
    const params = new URLSearchParams({
      action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrlimit: "10",
      gsrsearch: `filetype:bitmap filemime:jpeg filew:>1000 ${query}`, prop: "imageinfo", iiprop: "url", iiurlwidth: "960",
    })
    const res = await ask(`https://commons.wikimedia.org/w/api.php?${params}`, 5_000)
    const data: { error?: object; query?: { pages?: Record<string, Page> } } = await res.json()
    if (data.error) return []
    const found = Object.values(data.query?.pages ?? {}).sort((a, b) => a.index - b.index).flatMap((p) => p.imageinfo?.[0].thumburl ?? [])
    cache.set(query, found)
    return found
  } catch {
    return []
  }
}

export function searchPhotos(query: string): Promise<string[]> {
  const job = queue.then(async () => {
    const q = query.trim()
    const found = await search(q)
    return found.length ? found : (await articlePhotos([q])).get(q) ?? []
  })
  queue = job
  return job
}
