// Lo que comparten las pruebas: navegador, respuestas simuladas y medidas.
import { createHash } from "crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"
import { chromium } from "playwright-core"
export const B = `http://localhost:${process.env.PUERTO ?? 4310}`, OUT = new URL("./capturas/", import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
// Por partes, como Cloudinary: sin eso el navegador no puede adelantar.
const video = (r) => { const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range ?? "bytes=0-"), from = +m[1], to = m[2] ? +m[2] : clip.length - 1; return r.fulfill({ status: 206, headers: { "content-type": "video/mp4", "accept-ranges": "bytes", "content-range": `bytes ${from}-${to}/${clip.length}` }, body: clip.subarray(from, to + 1) }) }
export const clip = readFileSync(new URL("./fake/video.mp4", import.meta.url))
export const b = await chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${new URL("./fake/voz.wav", import.meta.url).pathname}`] }); export const errors = []; const pics = new Map()
// Las fotos de prueba se bajan una vez y quedan en la carpeta temporal: sin red, las pruebas andan igual.
const SHELF = join(tmpdir(), "soulies-fotos"); mkdirSync(SHELF, { recursive: true })
async function download(u) {
  const file = join(SHELF, createHash("sha1").update(u).digest("hex"))
  if (existsSync(file)) return readFileSync(file)
  for (let i = 0; i < 4; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); const body = Buffer.from(await r.arrayBuffer()); writeFileSync(file, body); return body } catch { await new Promise((f) => setTimeout(f, 500 * (i + 1))) }
  return readFileSync(new URL("../public/icon-512.png", import.meta.url))
}
export const pic = (u) => { if (!pics.has(u)) pics.set(u, download(u)); return pics.get(u) }
let fails = 0; export const failed = () => fails, fail = () => fails++; export const sent = []
export const ok = (n, c, x = "") => { if (!c) fails++; console.log(c ? "ok  " : "FAIL", n, x) }
export async function ctx(w = 390, h = 844, opt = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "es-ES", timezoneId: opt.tz ?? "Europe/Madrid", reducedMotion: opt.rm })
  const p = await c.newPage(); p.setDefaultTimeout(8000)
  // Los datos de prueba giran alrededor de este día. Sólo se corre Date: el reloj de Playwright también altera las animaciones.
  await c.addInitScript((shift) => { const Real = Date; window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift) } static now() { return Real.now() + shift } } }, Date.parse("2026-12-18T17:15:00+01:00") - Date.now())
  p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200))); p.on("pageerror", (e) => errors.push("PAGE " + e.message.slice(0, 300)))
  await p.route("**/api/link-preview", (r) => r.fulfill({ json: { title: "Auriculares deportivos con cancelación de ruido y estuche de carga", image: `https://picsum.photos/seed/auris${r.request().postDataJSON().url.length}/800`, price: 129.99, store: "Tienda", blocked: false } }))
  await p.route("**/api/suggest", async (r) => { const { kind, turns, today, about, past } = r.request().postDataJSON(); sent.push({ kind, turns, about, past }); await new Promise((f) => setTimeout(f, 300))
    const img = (s) => `https://picsum.photos/seed/${s}/600`
    if (turns[0] === "falla") return r.fulfill({ status: 503, json: {} })
    if (turns[0] === "tarda") return // Nunca contesta: sólo se sale cancelando.
    const draft = (d) => r.fulfill({ json: { draft: { place: "", time: "", url: "", images: [img("club"), img("club2")], ...d } } }).catch(() => {})
    if (/fuimos/.test(turns[0])) return draft({ when: "past", name: "Juan Hansen en Input", place: "Input, Barcelona", date: turns[1] ? "2026-12-12" : "2026-12-11" })
    if (/vamos a ver/.test(turns[0])) return draft({ when: "upcoming", name: "Marco Faraone en Nitsa", place: "Nitsa, Barcelona", date: "2026-12-25" })
    if (kind === "plan") return r.fulfill({ json: turns.length === 1 ? { question: "¿En qué ciudad?", options: ["Barcelona", "Madrid"] } : { name: "Cena", items: [{ name: "Cena con jazz", why: "Música en vivo y vistas al puerto", place: "Jamboree, Plaça Reial 17", date: "2026-12-26", time: "21:00", url: "https://www.jamboree.test/jazz", images: ["https://picsum.photos/rota", img("jazz"), img("jazz2"), img("jazz3")] }, { name: "Paseo por el Born", why: "Tranquilo y gratis", place: "El Born", date: "", time: "", url: "", images: [] }], offline: true } })
    return r.fulfill({ json: { name: "Auriculares", items: ["a", "b", "c", "d"].map((x, i) => ({ name: `Modelo ${x.toUpperCase()}`, why: "Para correr", url: `https://t.test/${x}`, store: i % 2 ? "IKEA" : "Amazon", price: 20 + i * 10.5, image: img("p" + x) })) } }) })
  await p.route("**/api/photos?*", (r) => /ocupado/.test(r.request().url()) ? r.fulfill({ status: 503, json: { images: [] } }) : r.fulfill({ json: { images: /nada/.test(r.request().url()) ? [] : ["https://picsum.photos/seed/busca1/600", "https://picsum.photos/seed/busca2/600"] } }))
  // Cloudinary de mentira: si le mandan una dirección devuelve la misma; si le mandan un archivo, otra.
  await p.route("**/api.cloudinary.com/**", (r) => { const body = r.request().postDataBuffer()?.toString("latin1") ?? ""; sent.push({ subida: body.match(/couple-goals[^\r\n]*/)?.[0] }); if (/video\/upload/.test(r.request().url())) return r.fulfill({ json: { secure_url: "https://res.cloudinary.com/x/video/upload/v1/couple/clip.mov", public_id: "v" } }); return r.fulfill({ json: { secure_url: body.match(/https:\/\/picsum[^\r\n]*/)?.[0] ?? "https://picsum.photos/seed/subida/600", public_id: "x" } }) })
  // El original no abre: así se prueba también la copia liviana.
  await p.route("**/res.cloudinary.com/**", async (r) => { const u = r.request().url(); return /\.jpg$/.test(u) ? r.fulfill({ contentType: "image/jpeg", body: await pic("https://picsum.photos/seed/poster/600/900") }) : /\.mp4$/.test(u) ? video(r) : r.fulfill({ status: 404 }) })
  await p.route("**/api/cloudinary-delete", (r) => { sent.push({ borra: r.request().postDataJSON() }); return r.fulfill({ json: { ok: true } }) })
  await p.route("**/api/push-notify", (r) => r.fulfill({ json: {} })); await p.route("**maps.googleapis.com/**", (r) => r.abort())
  await p.route("**picsum.photos/**", async (r) => /rota/.test(r.request().url()) ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: "image/jpeg", body: await pic(r.request().url()) }))
  if (opt.empty) await p.addInitScript(() => localStorage.setItem("empty", "1"))
  await p.goto(B + "/"); await p.waitForURL("**/dashboard"); await p.getByText("juntos", { exact: false }).first().waitFor(); return p
}
export const db = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__db ?? {})))
export const settle = (p) => p.evaluate(() => new Promise((done) => { let last = "", same = 0; const t0 = performance.now(); const f = () => { const now = [...document.querySelectorAll("body *")].map((e) => { const r = e.getBoundingClientRect(); return `${r.x | 0},${r.y | 0},${r.width | 0},${r.height | 0},${getComputedStyle(e).opacity}` }).join(); same = now === last && [...document.images].every((i) => i.complete) ? same + 1 : 0; last = now; same > 8 || performance.now() - t0 > 4000 ? done() : requestAnimationFrame(f) }; requestAnimationFrame(f) }))
export const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - screen.width)
export const small = (p) => p.evaluate(() => [...document.querySelectorAll("button,a,input:not([hidden])")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.width < 40 || r.height < 40) && !e.closest("[inert]") }).map((e) => (e.ariaLabel || e.textContent || e.placeholder).slice(0, 30) + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height)))
export const shot = (p, n, full) => p.screenshot({ path: OUT + n + ".png", fullPage: full })
// Mide de dónde arranca la hoja y a dónde vuelve.
export const track = (p) => p.evaluate(() => { window.__track = []; const t0 = performance.now(); const f = () => { const e = document.querySelector("[data-morph]"); if (e) { const r = e.getBoundingClientRect(); window.__track.push([r.x, r.y, r.width, r.height].map(Math.round)) } if (performance.now() - t0 < 1500) requestAnimationFrame(f) }; requestAnimationFrame(f) })
export const fromButton = async (p, name, shotName) => {
  const button = p.locator("main").getByRole("button", { name, exact: true }); await button.scrollIntoViewIfNeeded(); await settle(p); const r = await button.boundingBox(); const y = await p.evaluate(() => scrollY)
  await track(p); await button.click(); if (shotName) { await p.waitForTimeout(70); await shot(p, shotName) } await p.getByRole("dialog").waitFor(); await settle(p); const t = await p.evaluate(() => window.__track); const first = t[0], last = t.at(-1)
  const near = first && Math.abs(first[0] + first[2] / 2 - (r.x + r.width / 2)) < 40 && first[1] > r.y - 260 && first[1] <= r.y + 12 && first[3] < 420
  ok(`la hoja sale de "${name}"`, near && last[3] > 700, JSON.stringify({ boton: [r.x, r.y, r.width, r.height].map(Math.round), scroll: y, primero: first, ultimo: last }))
}
