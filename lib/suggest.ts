import { fetchPreview, HEADERS, type FetchedPreview } from "@/lib/fetchPreview"
import { askJson, searchWeb } from "@/lib/gemini"
import { parsePrice } from "@/lib/linkPreview"
import { articlePhotos, artistPhotos, searchPhotos } from "@/lib/photos"
import type { About, PlanDraft, PlanPick, ProductPick, Suggestion } from "@/lib/types"

const S = { type: "STRING" }
/** Lo que hace falta saber para encontrarle fotos a algo. */
interface Look { artist: string; spot: string; site: string; article: string; theme: string; photo: string }
interface Draft extends Look { name: string; why: string; place: string; date: string; time: string }
const LOOK = { artist: S, spot: S, site: S, article: S, theme: S, photo: S }
const DRAFT = { name: S, why: S, place: S, date: S, time: S, ...LOOK }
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

/** `quick`: no pregunta ni gasta búsquedas de Google. Lo usa Souly, que busca varias cosas a la vez. */
export async function suggestProducts(turns: string[], about: Partial<About>, quick = false): Promise<Suggestion<ProductPick>> {
  const known = [about.clothes && `talle de ropa ${about.clothes}`, about.shoes && `calzado ${about.shoes}`, about.ring && `anillo ${about.ring}`, about.likes && `gustos: ${about.likes}`].filter(Boolean).join("; ")
  const plan = await askJson<{ question: string; options: string[]; name: string; query: string; minPrice: number; maxPrice: number; home: boolean }>(
    `Ayudás a encontrar un producto para comprar en España. ${ASK}${answered(turns)}
"name": nombre corto de lo que busca, sin precio ni condiciones. "query": búsqueda de 2 a 6 palabras para el buscador de una tienda, sin precios. "minPrice" y "maxPrice": límites en euros que haya dicho, o 0. "home": true sólo si es algo que vende IKEA.`,
    `${conversation(turns)}${known ? `\nSobre la persona (usalo sólo si viene al caso): ${known}` : ""}`,
    { type: "OBJECT", properties: { question: S, options: { type: "ARRAY", items: S }, name: S, query: S, minPrice: { type: "NUMBER" }, maxPrice: { type: "NUMBER" }, home: { type: "BOOLEAN" } }, required: ["question", "options", "name", "query", "minPrice", "maxPrice", "home"] },
  )
  if (plan.question && turns.length === 1 && !quick) return { question: plan.question, options: plan.options.slice(0, 4) }

  const limits = [plan.minPrice && `desde ${plan.minPrice} €`, plan.maxPrice && `hasta ${plan.maxPrice} €`].filter(Boolean).join(" ")
  const results = await Promise.allSettled([quick ? [] : web(`${plan.query} ${limits}`), amazon(plan.query), plan.home ? ikea(plan.query) : []])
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

export const shift = (key: string, days: number) => new Date(Date.parse(`${key}T12:00:00Z`) + days * 864e5).toISOString().slice(0, 10)
export const weekdayOf = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "long", timeZone: "UTC" })

/** Los modelos chicos se equivocan sumando días: se les da la cuenta hecha. */
function calendar(today: string): string {
  const days = [1, 2, 3, 4, 5, 6, 7].map((n) => `${weekdayOf(shift(today, n))}: pasado ${shift(today, n - 7 || -7)}, que viene ${shift(today, n)}`)
  return `Ayer fue ${shift(today, -1)}, anteayer ${shift(today, -2)}, mañana es ${shift(today, 1)}, pasado mañana ${shift(today, 2)}. ${days.join("; ")}. Con verbo en pasado, un día sin aclarar es el pasado; con verbo en presente o futuro, el que viene.`
}

const DETAILS = `"artist": nombre del músico, banda o DJ que van a ver, sólo el nombre; vacío si no hay. "spot": sólo el nombre propio del lugar, o vacío. "site": dirección de la web oficial del lugar, con https, sólo si estás seguro; si no, vacío. "article": título exacto del artículo de Wikipedia en inglés sobre ese lugar o, si no tiene, sobre su barrio o ciudad ("Park Güell", "El Born, Barcelona"). "theme": título exacto de un artículo de Wikipedia en inglés sobre lo que van a hacer o ver, con fotos lindas y distinto en cada plan ("Tapas", "Pottery", "Jazz club"). "photo": 2 o 3 palabras en inglés para buscar una foto de eso.`

export async function suggestPlans(turns: string[], { city, likes }: Partial<About>, today: string, day: string, past: boolean): Promise<Suggestion<PlanPick>> {
  const context = [`Hoy es ${weekdayOf(today)} ${today}.`, city && `Vive en ${city}.`, likes && `Gustos: ${likes}.`, day && `Eligieron el día ${day}.`].filter(Boolean).join(" ")
  const ask = await askJson<{ when: PlanDraft["when"] | "suggest"; question: string; options: string[]; search: string } & Draft>(
    `Ayudás a una pareja a guardar y armar sus planes. Primero decidí "when":
- "past": cuentan algo que ya hicieron ("el viernes fuimos a ver a tal en tal lugar", "ayer cenamos en Koy").
- "upcoming": cuentan algo que ya decidieron hacer, con un evento, lugar o actividad definidos ("el sábado vamos a ver a tal en tal lugar", "cena con mis padres el 3").
- "idea": quieren dejar anotado algo definido pero sin fecha ("algún día queremos ir a Lisboa", "anotá que tenemos que probar Koy").
- "suggest": piden propuestas o que busques, porque todavía no saben qué hacer ("algo romántico", "qué hacemos el finde", "un restaurante barato en Gràcia").
Si es "past", "upcoming" o "idea" sólo hay que anotarlo: "question" vacío siempre, aunque falten datos, y no propongas otra cosa. Los nombres propios que no conozcas son artistas o lugares: respetalos y corregí sólo mayúsculas y errores evidentes.
Si es "suggest": ${ASK} Si hace falta saber la ciudad y no la tenés, preguntala.${answered(turns)}${past ? '\nMarcaron que el plan ya pasó: "when" es "past".' : ""}
"search": sólo en "suggest", qué buscar en internet, con ciudad y fechas concretas (YYYY-MM-DD) si corresponde. "name": nombre corto del plan, hasta 40 caracteres, sin la fecha ("Marco Faraone en Nitsa"). "place": lugar y, si la sabés, dirección y ciudad; vacío si no lo dijeron. "date" (YYYY-MM-DD): el día que dijeron, según el calendario; vacío si no dijeron un día. "time" (HH:MM): sólo si la dijeron; si no, vacío. ${DETAILS} "why": vacío.`,
    `${context}\nCalendario: ${calendar(today)}\n${conversation(turns)}`,
    { type: "OBJECT", properties: { when: { type: "STRING", enum: ["past", "upcoming", "idea", "suggest"] }, question: S, options: { type: "ARRAY", items: S }, search: S, ...DRAFT }, required: ["when", "question", "options", "search", ...Object.keys(DRAFT)] },
  )
  const when = past ? "past" : ask.when
  if (when !== "suggest") return { draft: await note(ask, when, today, city) }
  if (ask.question && turns.length === 1) return { question: ask.question, options: ask.options.slice(0, 4) }

  const { text: found, urls } = await searchWeb(`${context}\nBusca 5 planes concretos y vigentes para una pareja: ${ask.search}. Para cada uno: nombre del lugar o evento, dirección, fecha y hora si es un evento, precio y por qué vale la pena. Prefiere páginas oficiales. Una línea por plan, sin introducción.`, 14_000)
  const pages = (await Promise.all(urls.map((u) => fetchPreview(u, 6_000)))).filter((p) => !p.blocked)
  const { plans } = await askJson<{ plans: (Draft & { source: number })[] }>(
    `Armá hasta 5 planes para una pareja${found ? ' usando sólo lo que dice "Encontrado"' : ". No hay resultados de internet: proponé actividades o lugares muy conocidos que sigan abiertos, sin inventar eventos, fechas ni horarios"}. "name": máximo 40 caracteres. "why": una frase de hasta 14 palabras. "place": lugar y dirección, o vacío. "date" (YYYY-MM-DD) y "time" (HH:MM): sólo si el evento las tiene o la pareja las pidió; si no, vacío. "source": número de la fuente que habla de ese plan, o -1. ${DETAILS} Español rioplatense.`,
    `${context}\n${conversation(turns)}\n\nEncontrado:\n${found}\n\nFuentes:\n${pages.map((p, i) => `${i}. ${p.title ?? p.store} (${p.store})`).join("\n")}`,
    { type: "OBJECT", properties: { plans: { type: "ARRAY", items: { type: "OBJECT", properties: { ...DRAFT, source: { type: "INTEGER" } }, required: [...Object.keys(DRAFT), "source"] } } }, required: ["plans"] },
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

/** Lo que ya está decidido no se busca: se ordena en los campos del formulario y se le ponen fotos. */
async function note(draft: Draft, when: PlanDraft["when"], today: string, city?: string): Promise<PlanDraft> {
  const { url, images } = await illustrate(draft, undefined, await articlePhotos([draft.article, draft.theme]), city)
  const { name, place, date, time } = draft
  const fits = /^\d{4}-\d{2}-\d{2}$/.test(date) && (when === "past" ? date <= today : when === "upcoming" && date >= today)
  return { when, name, place, url, images, date: fits ? date : "", time: /^\d{2}:\d{2}$/.test(time) ? time : "" }
}

/** Buscar fotos a mano: primero se entiende qué es (artista, sala, ciudad, actividad) y después se va a la fuente que lo tiene. */
export async function findPhotos(query: string, place: string): Promise<string[]> {
  try {
    const look = await askJson<Look>(
      `Alguien busca una foto de portada para un plan de pareja y escribió unas palabras. Decí qué es para ir a buscarla. Un nombre y apellido que no conozcas, o seguido de "dj" o "banda", es un artista: no lo cambies por otro parecido, pero separá las palabras si las pegaron ("juanhansen dj" es "Juan Hansen"). Un nombre con una ciudad suele ser un local ("input barcelona" es la sala Input). ${DETAILS} En "site" arriesgá la dirección más probable del local: después se comprueba. Si sólo nombran a un artista, "spot", "site", "article", "theme" y "photo" van vacíos. Si no es un artista, completá siempre "photo".`,
      `Escribió: ${query}${place ? `\nLugar del plan: ${place}` : ""}`,
      { type: "OBJECT", properties: LOOK, required: Object.keys(LOOK) },
    )
    const { images } = await illustrate(look, undefined, await articlePhotos([look.article, look.theme]))
    if (images.length) return images
  } catch (e) {
    console.warn("[photos] sin IA:", (e as Error).message)
  }
  const bank = await searchPhotos(query)
  return bank.length ? bank : googlePhotos(query)
}

/** Último recurso: Google no da imágenes, sólo páginas. Gasta una de las 20 búsquedas del día. */
async function googlePhotos(query: string): Promise<string[]> {
  const { urls } = await searchWeb(`Busca páginas con fotos de: ${query}`, 10_000)
  const pages = (await Promise.all(urls.slice(0, 6).map((u) => fetchPreview(u, 5_000)))).filter((p) => !p.blocked)
  const words = plain(query).split(/\W+/).filter((w) => w.length > 2 && !COMMON.test(w))
  const about = (text: string | null) => words.some((w) => plain(text ?? "").includes(w))
  return [...new Set(pages.filter((p) => about(p.title)).flatMap((p) => [p.image ?? "", ...p.images.filter((i) => about(i.alt)).map((i) => i.url)]).filter(Boolean))].slice(0, 12)
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
const COMMON = /^(restaurante?|museu?o?|parque?|teatre?o|hotel|centr[eo]|casa|mercat|mercado|espai|espacio|fundacio[n]?|palau|palacio|para|with|the|del|les|los|las)$/

/** Fotos del plan: primero el artista, después las de la web del lugar, las de Wikipedia y, si faltan, un banco de fotos. */
async function illustrate({ artist, spot, site, article, theme, photo }: Look, source: FetchedPreview | undefined, articles: Map<string, string[]>, city = ""): Promise<{ url: string; images: string[] }> {
  const own = plain(city).split(/\W+/)
  const words = plain(spot).split(/\W+/).filter((w) => w.length > 2 && !COMMON.test(w) && !own.includes(w))
  const about = (text: string) => words.some((w) => plain(text).includes(w))
  const [official, { portrait, covers }] = await Promise.all([/^https:\/\//.test(site) ? fetchPreview(site, 5_000) : null, artistPhotos(artist)])
  // La dirección la propone el modelo: sólo vale si la página habla de ese lugar.
  const real = official && !official.blocked && about(`${official.title ?? ""} ${new URL(official.url).hostname}`) ? official : null
  const fromSource = source ? (about(source.title ?? "") ? source.images : source.images.filter((i) => about(i.alt))) : []
  // En las webs, los PNG casi siempre son logos y carteles.
  const web = [...(real?.images ?? []), ...fromSource].map((i) => i.url).filter((u) => !/\.png$/i.test(new URL(u).pathname)).slice(0, 10)
  const place = articles.get(article.trim()) ?? [], mood = articles.get(theme.trim()) ?? []
  // Si el artículo es del lugar mismo y no del barrio, su portada es la foto más segura.
  // Si es del barrio o la ciudad, va al final: dice menos del plan que lo que van a hacer.
  const images = [...portrait, ...(about(article) ? [...place.slice(0, 1), ...web, ...place.slice(1, 5), ...mood.slice(0, 5)] : [...web, ...mood.slice(0, 5), ...place.slice(0, 3)]), ...covers]
  if (images.length < 3 && photo) images.push(...await searchPhotos(photo))
  if (!images.length && source?.image) images.push(source.image)
  return { url: source?.url ?? real?.url ?? "", images: [...new Set(images)] }
}
