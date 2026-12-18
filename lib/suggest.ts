import { fetchPreview, HEADERS, type FetchedPreview } from "@/lib/fetchPreview"
import { askJson, searchWeb } from "@/lib/gemini"
import { parsePrice } from "@/lib/linkPreview"
import { articlePhotos, searchPhotos } from "@/lib/photos"
import type { About, PlanPick, ProductPick, Suggestion } from "@/lib/types"

const S = { type: "STRING" }
const text = (s: string) => s.replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&amp;/g, "&").trim()

type Candidate = Omit<ProductPick, "name" | "why"> & { title: string }

async function amazon(query: string): Promise<Candidate[]> {
  const res = await fetch(`https://www.amazon.es/s?k=${encodeURIComponent(query)}`, { headers: HEADERS, signal: AbortSignal.timeout(9_000) })
  if (!res.ok) return []
  const found = new Map<string, Candidate>()
  for (const card of (await res.text()).split(/(?=<div[^>]*data-asin="[A-Z0-9]{10}")/).slice(1)) {
    const asin = card.match(/data-asin="(\w+)"/)![1]
    const title = card.match(/<h2[^>]*aria-label="([^"]+)"/)?.[1]
    const image = card.match(/<img[^>]*class="s-image"[^>]*>/)?.[0].match(/src="([^"]+)"/)?.[1]
    const price = parsePrice(card.match(/a-offscreen">([^<]+)</)?.[1])
    if (!title || !image || !price || found.has(asin) || /^Anuncio patrocinado/.test(title)) continue
    found.set(asin, { title: text(title), price, image: image.replace("_AC_UL320_", "_AC_UL640_"), store: "Amazon", url: `https://www.amazon.es/dp/${asin}` })
    if (found.size === 12) break
  }
  return [...found.values()]
}

interface IkeaProduct { name: string; typeName: string; mainImageUrl: string; pipUrl: string; salesPrice?: { numeral?: number } }

async function ikea(query: string): Promise<Candidate[]> {
  const res = await fetch(`https://sik.search.blue.cdtapps.com/es/es/search-result-page?q=${encodeURIComponent(query)}&size=6&types=PRODUCT`, { signal: AbortSignal.timeout(6_000) })
  if (!res.ok) return []
  const items: { product?: IkeaProduct }[] = (await res.json()).searchResultPage?.products?.main?.items ?? []
  return items.flatMap(({ product: p }) => p?.salesPrice?.numeral && p.mainImageUrl
    ? [{ title: `${p.name} ${p.typeName}`, price: p.salesPrice.numeral, image: p.mainImageUrl, store: "IKEA", url: p.pipUrl }] : [])
}

async function web(query: string): Promise<Candidate[]> {
  const { urls } = await searchWeb(`comprar ${query} precio tienda online España. Responde sólo con una lista de 6 productos: nombre y tienda, sin explicaciones.`, 7_000)
  const pages = await Promise.all(urls.map((u) => fetchPreview(u, 4_000)))
  return pages.flatMap((p) => {
    if (p.products.length > 3) return p.products.slice(0, 12).map((x) => ({ title: x.title!, price: x.price!, image: x.image!, store: x.store, url: x.url }))
    return p.title && p.image && p.price ? [{ title: p.title, price: p.price, image: p.image, store: p.store, url: p.url }] : []
  })
}

const ASK = `Si falta un dato sin el cual cualquier sugerencia sería a ciegas, hacé UNA pregunta corta en "question" con 2 a 4 respuestas posibles en "options". Nombrar un producto concreto alcanza (por ejemplo, "freidora de aire" o "perfume floral"): no preguntes tamaño, color, marca ni presupuesto. En la duda, dejá "question" vacío: es lo normal. Viven en España. Escribí en español rioplatense, breve.`
const answered = (turns: string[]) => (turns.length > 1 ? "\nYa respondió o ajustó el pedido: no preguntes nada más." : "")
const conversation = (turns: string[]) => `Pedido: ${turns[0]}${turns.slice(1).map((t) => `\nDespués agregó: ${t}`).join("")}`

export async function suggestProducts(turns: string[], about: Partial<About>): Promise<Suggestion<ProductPick>> {
  const known = [about.clothes && `talle de ropa ${about.clothes}`, about.shoes && `calzado ${about.shoes}`, about.ring && `anillo ${about.ring}`, about.likes && `gustos: ${about.likes}`].filter(Boolean).join("; ")
  const plan = await askJson<{ question: string; options: string[]; name: string; query: string; minPrice: number; maxPrice: number; home: boolean }>(
    `Ayudás a encontrar un producto para comprar en España. ${ASK}${answered(turns)}
"name": nombre corto de lo que busca, sin precio ni condiciones. "query": búsqueda de 2 a 6 palabras para el buscador de una tienda, sin precios. "minPrice" y "maxPrice": límites en euros que haya dicho, o 0. "home": true sólo si es algo que vende IKEA.`,
    `${conversation(turns)}${known ? `\nSobre la persona (usalo sólo si viene al caso): ${known}` : ""}`,
    { type: "OBJECT", properties: { question: S, options: { type: "ARRAY", items: S }, name: S, query: S, minPrice: { type: "NUMBER" }, maxPrice: { type: "NUMBER" }, home: { type: "BOOLEAN" } }, required: ["question", "options", "name", "query", "minPrice", "maxPrice", "home"] },
  )
  if (plan.question && turns.length === 1) return { question: plan.question, options: plan.options.slice(0, 4) }

  const limits = [plan.minPrice && `desde ${plan.minPrice} €`, plan.maxPrice && `hasta ${plan.maxPrice} €`].filter(Boolean).join(" ")
  const results = await Promise.allSettled([web(`${plan.query} ${limits}`), amazon(plan.query), plan.home ? ikea(plan.query) : []])
  const all = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((c) => c.price >= plan.minPrice && (!plan.maxPrice || c.price <= plan.maxPrice))
  if (!all.length) return { name: plan.name, items: [] }

  // El modelo sólo elige por número: precio, foto y link salen siempre de la tienda.
  const { picks } = await askJson<{ picks: { i: number; name: string; why: string }[] }>(
    `Elegí hasta 10 productos que cumplan el pedido, del mejor al peor. Descartá accesorios, recambios y lo que no corresponda. Variá tiendas y precios si hay opciones buenas. "name": nombre corto y reconocible (marca y modelo, máximo 45 caracteres). "why": máximo 8 palabras con lo que lo distingue, sólo con datos que estén en el título. Español rioplatense.`,
    `${conversation(turns)}\n\n${all.map((c, i) => `${i}. ${c.title.slice(0, 160)} | ${c.price} € | ${c.store}`).join("\n")}`,
    { type: "OBJECT", properties: { picks: { type: "ARRAY", items: { type: "OBJECT", properties: { i: { type: "INTEGER" }, name: S, why: S }, required: ["i", "name", "why"] } } }, required: ["picks"] },
  )
  const seen = new Set<string>()
  const items = picks.flatMap(({ i, name, why }) => {
    const c = all[i]
    if (!c || seen.has(c.url)) return []
    seen.add(c.url)
    return [{ name, why, url: c.url, store: c.store, price: c.price, image: c.image }]
  })
  // Hasta 3 por tienda; el resto completa sólo si faltan opciones.
  const perStore = new Map<string, number>()
  const first: ProductPick[] = [], rest: ProductPick[] = []
  for (const item of items) {
    const n = perStore.get(item.store) ?? 0
    perStore.set(item.store, n + 1)
    ;(n < 3 ? first : rest).push(item)
  }
  return { name: plan.name, items: [...first, ...rest].slice(0, 6) }
}

export async function suggestPlans(turns: string[], { city, likes }: Partial<About>, today: string, day: string): Promise<Suggestion<PlanPick>> {
  const weekday = new Date(`${today}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "long", timeZone: "UTC" })
  const context = [`Hoy es ${weekday} ${today}.`, city && `Vive en ${city}.`, likes && `Gustos: ${likes}.`, day && `Eligieron el día ${day}.`].filter(Boolean).join(" ")
  const ask = await askJson<{ question: string; options: string[]; search: string; name: string }>(
    `Ayudás a una pareja a armar un plan juntos. ${ASK}${answered(turns)} Si hace falta saber la ciudad y no la tenés, preguntala.
"search": qué buscar en internet, con ciudad y fechas concretas (YYYY-MM-DD) si corresponde. "name": nombre corto del plan.`,
    `${context}\n${conversation(turns)}`,
    { type: "OBJECT", properties: { question: S, options: { type: "ARRAY", items: S }, search: S, name: S }, required: ["question", "options", "search", "name"] },
  )
  if (ask.question && turns.length === 1) return { question: ask.question, options: ask.options.slice(0, 4) }

  const { text: found, urls } = await searchWeb(`${context}\nBusca 5 planes concretos y vigentes para una pareja: ${ask.search}. Para cada uno: nombre del lugar o evento, dirección, fecha y hora si es un evento, precio y por qué vale la pena. Prefiere páginas oficiales. Una línea por plan, sin introducción.`, 14_000)
  const pages = (await Promise.all(urls.map((u) => fetchPreview(u, 6_000)))).filter((p) => !p.blocked)
  const { plans } = await askJson<{ plans: PlanDraft[] }>(
    `Armá hasta 5 planes para una pareja${found ? ' usando sólo lo que dice "Encontrado"' : ". No hay resultados de internet: proponé actividades o lugares muy conocidos que sigan abiertos, sin inventar eventos, fechas ni horarios"}. "name": máximo 40 caracteres. "why": una frase de hasta 14 palabras. "place": lugar y dirección, o vacío. "date" (YYYY-MM-DD) y "time" (HH:MM): sólo si el evento las tiene o la pareja las pidió; si no, vacío. "source": número de la fuente que habla de ese plan, o -1. "spot": sólo el nombre propio del lugar, o vacío. "site": dirección de la web oficial del lugar, con https, sólo si estás seguro; si no, vacío. "article": título exacto del artículo de Wikipedia en inglés sobre ese lugar o, si no tiene, sobre su barrio o ciudad ("Park Güell", "El Born, Barcelona"). "theme": título exacto de un artículo de Wikipedia en inglés sobre lo que van a hacer o ver, con fotos lindas y distinto en cada plan ("Tapas", "Pottery", "Jazz club"). "photo": 2 o 3 palabras en inglés para buscar una foto de eso. Español rioplatense.`,
    `${context}\n${conversation(turns)}\n\nEncontrado:\n${found}\n\nFuentes:\n${pages.map((p, i) => `${i}. ${p.title ?? p.store} (${p.store})`).join("\n")}`,
    { type: "OBJECT", properties: { plans: { type: "ARRAY", items: { type: "OBJECT", properties: { name: S, why: S, place: S, date: S, time: S, source: { type: "INTEGER" }, spot: S, site: S, article: S, theme: S, photo: S }, required: ["name", "why", "place", "date", "time", "source", "spot", "site", "article", "theme", "photo"] } } }, required: ["plans"] },
  )
  // Sin internet, una fecha sólo vale si la pidieron ellos.
  const dated = !!found || !!day || /\d|hoy|mañana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|finde|semana/i.test(turns.join(" "))
  const drafts = plans.slice(0, 5)
  const articles = await articlePhotos(drafts.flatMap((p) => [p.article, p.theme]))
  const items = await Promise.all(drafts.map(async (plan) => {
    const { name, why, place, date, time } = plan
    const { url, images } = await illustrate(plan, pages[plan.source], articles, city)
    return {
      name, why, place, url, images,
      date: dated && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today ? date : "",
      time: found && /^\d{2}:\d{2}$/.test(time) ? time : "",
    }
  }))
  return { name: ask.name, items, offline: !found }
}

interface PlanDraft { name: string; why: string; place: string; date: string; time: string; source: number; spot: string; site: string; article: string; theme: string; photo: string }

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
const COMMON = /^(restaurante?|museu?o?|parque?|teatre?o|hotel|centr[eo]|casa|mercat|mercado|espai|espacio|fundacio[n]?|palau|palacio|para|with|the|del|les|los|las)$/

/** Fotos del plan: primero las de la web del lugar, después las de Wikipedia y, si faltan, un banco de fotos. */
async function illustrate({ spot, site, article, theme, photo }: PlanDraft, source: FetchedPreview | undefined, articles: Map<string, string[]>, city = ""): Promise<{ url: string; images: string[] }> {
  const own = plain(city).split(/\W+/)
  const words = plain(spot).split(/\W+/).filter((w) => w.length > 2 && !COMMON.test(w) && !own.includes(w))
  const about = (text: string) => words.some((w) => plain(text).includes(w))
  const official = /^https:\/\//.test(site) ? await fetchPreview(site, 5_000) : null
  // La dirección la propone el modelo: sólo vale si la página habla de ese lugar.
  const real = official && !official.blocked && about(`${official.title ?? ""} ${new URL(official.url).hostname}`) ? official : null
  const fromSource = source ? (about(source.title ?? "") ? source.images : source.images.filter((i) => about(i.alt))) : []
  // En las webs, los PNG casi siempre son logos y carteles.
  const web = [...(real?.images ?? []), ...fromSource].map((i) => i.url).filter((u) => !/\.png$/i.test(new URL(u).pathname)).slice(0, 10)
  const place = articles.get(article.trim()) ?? [], mood = articles.get(theme.trim()) ?? []
  // Si el artículo es del lugar mismo y no del barrio, su portada es la foto más segura.
  const images = [...(about(article) ? place.slice(0, 1) : []), ...web, ...place.slice(0, 5), ...mood.slice(0, 5)]
  if (images.length < 3 && photo) images.push(...await searchPhotos(photo))
  if (!images.length && source?.image) images.push(source.image)
  return { url: source?.url ?? real?.url ?? "", images: [...new Set(images)] }
}
