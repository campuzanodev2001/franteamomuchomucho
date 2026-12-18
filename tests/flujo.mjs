import { mkdirSync } from "fs"
import { chromium } from "playwright-core"
const B = "http://localhost:4310", OUT = new URL("./capturas/", import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const b = await chromium.launch({ channel: "chrome" }); const errors = []; const pics = new Map()
const pic = (u) => { if (!pics.has(u)) pics.set(u, fetch(u).then(async (r) => Buffer.from(await r.arrayBuffer()))); return pics.get(u) }
 let fails = 0; const sent = []
const ok = (n, c, x = "") => { if (!c) fails++; console.log(c ? "ok  " : "FAIL", n, x) }
async function ctx(w = 390, h = 844, opt = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "es-ES", timezoneId: opt.tz ?? "Europe/Madrid", reducedMotion: opt.rm })
  const p = await c.newPage(); p.setDefaultTimeout(8000)
  // Los datos de prueba giran alrededor de este día. Sólo se corre Date: el reloj de Playwright también altera las animaciones.
  await c.addInitScript((shift) => { const Real = Date; window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift) } static now() { return Real.now() + shift } } }, Date.parse("2026-12-18T17:15:00+01:00") - Date.now())
  p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200))); p.on("pageerror", (e) => errors.push("PAGE " + e.message.slice(0, 300)))
  await p.route("**/api/link-preview", (r) => r.fulfill({ json: { title: "x", image: "https://picsum.photos/seed/auris/800", price: 129.99, store: "Tienda", blocked: false } }))
  await p.route("**/api/suggest", async (r) => { const { kind, turns, today, about } = r.request().postDataJSON(); sent.push({ kind, turns, about }); await new Promise((f) => setTimeout(f, 300))
    const img = (s) => `https://picsum.photos/seed/${s}/600`
    if (turns[0] === "falla") return r.fulfill({ status: 503, json: {} })
    if (kind === "plan") return r.fulfill({ json: turns.length === 1 ? { question: "¿En qué ciudad?", options: ["Barcelona", "Madrid"] } : { name: "Cena", items: [{ name: "Cena con jazz", why: "Música en vivo y vistas al puerto", place: "Jamboree, Plaça Reial 17", date: "2026-12-26", time: "21:00", url: "https://www.jamboree.test/jazz", images: ["https://picsum.photos/rota", img("jazz"), img("jazz2"), img("jazz3")] }, { name: "Paseo por el Born", why: "Tranquilo y gratis", place: "El Born", date: "", time: "", url: "", images: [] }], offline: true } })
    return r.fulfill({ json: { name: "Auriculares", items: ["a", "b", "c", "d"].map((x, i) => ({ name: `Modelo ${x.toUpperCase()}`, why: "Para correr", url: `https://t.test/${x}`, store: i % 2 ? "IKEA" : "Amazon", price: 20 + i * 10.5, image: img("p" + x) })) } }) })
  await p.route("**/api/photos?*", (r) => /ocupado/.test(r.request().url()) ? r.fulfill({ status: 503, json: { images: [] } }) : r.fulfill({ json: { images: /nada/.test(r.request().url()) ? [] : ["https://picsum.photos/seed/busca1/600", "https://picsum.photos/seed/busca2/600"] } }))
  // Cloudinary de mentira: si le mandan una dirección devuelve la misma; si le mandan un archivo, otra.
  await p.route("**/api.cloudinary.com/**", (r) => { const body = r.request().postDataBuffer()?.toString("latin1") ?? ""; sent.push({ subida: body.match(/couple-goals[^\r\n]*/)?.[0] }); return r.fulfill({ json: { secure_url: body.match(/https:\/\/picsum[^\r\n]*/)?.[0] ?? "https://picsum.photos/seed/subida/600", public_id: "x" } }) })
  await p.route("**/api/push-notify", (r) => r.fulfill({ json: {} })); await p.route("**maps.googleapis.com/**", (r) => r.abort())
  await p.route("**picsum.photos/**", async (r) => /rota/.test(r.request().url()) ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: "image/jpeg", body: await pic(r.request().url()) }))
  if (opt.empty) await p.addInitScript(() => localStorage.setItem("empty", "1"))
  await p.goto(B + "/"); await p.waitForURL("**/dashboard"); await p.getByText("juntos", { exact: false }).first().waitFor(); return p
}
const db = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__db ?? {})))
const settle = (p) => p.evaluate(() => new Promise((done) => { let last = "", same = 0; const t0 = performance.now(); const f = () => { const now = [...document.querySelectorAll("body *")].map((e) => { const r = e.getBoundingClientRect(); return `${r.x | 0},${r.y | 0},${r.width | 0},${r.height | 0},${getComputedStyle(e).opacity}` }).join(); same = now === last && [...document.images].every((i) => i.complete) ? same + 1 : 0; last = now; same > 8 || performance.now() - t0 > 4000 ? done() : requestAnimationFrame(f) }; requestAnimationFrame(f) }))
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - screen.width)
const small = (p) => p.evaluate(() => [...document.querySelectorAll("button,a,input:not([hidden])")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.width < 40 || r.height < 40) && !e.closest("[inert]") }).map((e) => (e.ariaLabel || e.textContent || e.placeholder).slice(0, 30) + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height)))
const shot = (p, n, full) => p.screenshot({ path: OUT + n + ".png", fullPage: full })
// Mide de dónde arranca la hoja y a dónde vuelve.
const track = (p) => p.evaluate(() => { window.__track = []; const t0 = performance.now(); const f = () => { const e = document.querySelector("[role=dialog] form")?.previousElementSibling; if (e) { const r = e.getBoundingClientRect(); window.__track.push([r.x, r.y, r.width, r.height].map(Math.round)) } if (performance.now() - t0 < 1500) requestAnimationFrame(f) }; requestAnimationFrame(f) })
const fromButton = async (p, name, shotName) => {
  const button = p.locator("main").getByRole("button", { name, exact: true }); await button.scrollIntoViewIfNeeded(); await settle(p); const r = await button.boundingBox(); const y = await p.evaluate(() => scrollY)
  await track(p); await button.click(); if (shotName) { await p.waitForTimeout(70); await shot(p, shotName) } await p.getByRole("dialog").waitFor(); await settle(p); const t = await p.evaluate(() => window.__track); const first = t[0], last = t.at(-1)
  const near = first && Math.abs(first[0] + first[2] / 2 - (r.x + r.width / 2)) < 40 && first[1] > r.y - 260 && first[1] <= r.y + 12 && first[3] < 420
  ok(`la hoja sale de "${name}"`, near && last[3] > 700, JSON.stringify({ boton: [r.x, r.y, r.width, r.height].map(Math.round), scroll: y, primero: first, ultimo: last }))
}
const p = await ctx(); const step = async (n, f) => { try { await f() } catch (e) { fails++; console.log("FAIL", n, e.message.split("\n").slice(0, 3).join(" | ")); await shot(p, "err-" + n) } }
await step("inicio", async () => {
  await settle(p); await shot(p, "01-inicio"); await shot(p, "02-inicio-full", true)
  ok("orden", (await p.locator("main h1, main h2").allTextContents()).join(" > "))
  await p.getByLabel("Fecha en que empezaron").fill("2024-02-14"); await p.getByText("días juntos").waitFor()
  ok("dias juntos 1038", (await p.locator("section[aria-label=Juntos] p").first().textContent()).replace(/\D/g, "") === "1038")
  ok("sin desborde inicio", await overflow(p) <= 0, await overflow(p)); ok("tactiles inicio", !(await small(p)).length, await small(p))
  ok("cuenta regresiva", /d.*h.*m/.test(await p.getByRole("timer").textContent()))
})
await step("detalle", async () => {
  await p.getByRole("button", { name: "Ver plan" }).click(); await p.waitForTimeout(130); await shot(p, "03-morph-medio"); await settle(p); await shot(p, "04-detalle")
  const cal = await p.getByRole("link", { name: /calendario/ }).getAttribute("href"); const r = await p.request.get(B + cal); const t = await r.text()
  ok("ics", r.headers()["content-type"].startsWith("text/calendar") && /UID:/.test(t) && /DTSTAMP:\d{8}T\d{6}Z/.test(t) && /DTSTART:20261220T210000/.test(t), t.replace(/\r\n/g, " ").slice(0, 330))
  ok("mapa", (await p.locator("a[href*='maps.apple.com']").getAttribute("href")).includes("Barceloneta")); ok("tactiles detalle", !(await small(p)).length, await small(p))
  await p.goBack(); await settle(p); ok("atras cierra", !(await p.getByRole("dialog").count()) && p.url().endsWith("/dashboard"), p.url())
})
await step("planes", async () => {
  await p.getByRole("button", { name: "Planes", exact: true }).click(); await settle(p); await shot(p, "05-planes")
  await p.getByRole("button", { name: "Ideas" }).click(); await settle(p); await shot(p, "06-ideas")
  await p.getByRole("button", { name: "Hechos" }).click(); await settle(p); await shot(p, "07-hechos", true)
  ok("promedio 4,5", await p.getByRole("img", { name: "4,5 de 5" }).count() === 1); ok("falta tu nota", await p.getByText("Falta tu nota").count() === 1)
  await p.getByPlaceholder("Buscar").fill("picnic"); await p.getByText("Concierto").waitFor({ state: "detached" }); ok("buscar", await p.getByText("Picnic en el parque").count() === 1); await p.getByPlaceholder("Buscar").fill("")
  await p.getByText("Picnic en el parque").click(); await settle(p); await shot(p, "08-hecho-detalle", true); await shot(p, "08b-hecho")
  await p.getByRole("radio", { name: "3 de 5" }).click(); await p.getByRole("button", { name: "Guardar", exact: true }).click(); await p.getByRole("img", { name: "3,5 de 5" }).first().waitFor(); ok("nota recalculada 3,5", true)
  await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p)
})
await step("hecho", async () => {
  await p.getByRole("button", { name: "Ideas" }).click(); await p.getByText("aurora").click(); await settle(p)
  await p.getByRole("button", { name: "Ya lo hicimos" }).click(); await settle(p); await p.getByRole("radio", { name: "5 de 5" }).click(); await settle(p); await shot(p, "09-puntuar")
  await p.getByRole("button", { name: "Guardar nota" }).click(); await p.getByText("Sus notas").waitFor(); await settle(p); await shot(p, "10-puntuado")
  const a = (await db(p))["couples/c1/activities/i1"]; ok("idea pasa a hecho con fecha", a.status === "done" && !!a.date && a.name); await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p)
})
await step("crear", async () => {
  await p.getByRole("button", { name: "Agregar plan" }).click(); await p.waitForTimeout(110); await shot(p, "11-mas-medio"); await settle(p); await shot(p, "12-form")
  await p.getByLabel("Nombre del plan").fill("Viaje a Lisboa"); await p.getByRole("button", { name: "Ya pasó" }).click(); await settle(p)
  await p.getByLabel("Día").fill("2026-08-15"); await p.getByRole("radio", { name: "4 de 5" }).click(); await p.getByLabel("Lugar").fill("Lisboa"); await settle(p); await shot(p, "13-form-pasado"); ok("tactiles form", !(await small(p)).length, await small(p))
  await p.getByRole("button", { name: "Guardar" }).click(); await settle(p)
  let d = await db(p); let e = Object.entries(d).find(([, v]) => v.name === "Viaje a Lisboa"); ok("plan pasado", e[1].status === "done" && e[1].location.address === "Lisboa" && new Date(e[1].date.seconds * 1e3).toISOString().startsWith("2026-08-15")); ok("con mi nota", d[e[0] + "/reviews/dani"]?.rating === 4)
  await p.getByRole("button", { name: "Agregar plan" }).click(); await p.getByLabel("Nombre del plan").fill("Teatro"); await p.getByRole("button", { name: "Con fecha" }).click(); await settle(p); ok("sin dia no guarda", await p.getByRole("button", { name: "Guardar" }).isDisabled())
  await p.getByLabel("Día").fill("2026-12-30"); await p.getByRole("button", { name: "Guardar" }).click(); await settle(p); d = await db(p); e = Object.entries(d).find(([, v]) => v.name === "Teatro"); ok("plan futuro", e[1].status === "confirmed")
  await p.getByRole("button", { name: "Próximos" }).click(); await p.getByText("Teatro").click(); await settle(p); await p.getByRole("button", { name: "Editar plan" }).click(); await p.getByLabel("Nombre del plan").fill("Teatro Lliure"); await settle(p); await p.getByRole("button", { name: "Guardar" }).click(); await settle(p); await p.getByRole("heading", { name: "Teatro Lliure" }).waitFor(); ok("editar", true)
  await p.getByRole("button", { name: "Eliminar plan" }).click(); await settle(p); await shot(p, "14-eliminar"); await p.getByRole("button", { name: "Eliminar", exact: true }).click(); await settle(p); ok("eliminar cierra", !(await p.getByRole("dialog").count()) && !(await db(p))[e[0]])
})
await step("wishlist", async () => {
  await p.getByRole("button", { name: "Wishlist", exact: true }).click(); await settle(p); await p.getByRole("button", { name: "Agregar deseo" }).click(); await settle(p)
  await p.getByLabel("Nombre", { exact: true }).fill("Auriculares"); const l = p.getByLabel("Link de compra"); await l.fill("Mirá esto https://tienda.test/p/1"); await l.press("Enter"); await p.getByText("129,99").first().waitFor(); await l.fill("otra.test/x"); await settle(p); await shot(p, "15-deseo")
  await p.getByRole("button", { name: "Guardar" }).click(); await settle(p); await settle(p); const i = Object.values((await db(p))["couples/c1/config/wishlist"].items)[0]; ok("deseo con 2 links y precio", i.links.length === 2 && i.links.every((x) => x.price === 129.99), JSON.stringify(i.links)); await shot(p, "16-wishlist")
  await p.getByText("Auriculares").click(); await settle(p); await shot(p, "17-deseo-detalle"); ok("no puedo regalarme", !(await p.getByText("Se lo regalo yo").count())); await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p)
  await p.getByRole("button", { name: "De Fran" }).click(); await settle(p); ok("de Fran vacia", await p.getByText("Fran todavía no agregó").count() === 1)
})
await step("cta", async () => {
  ok("sin boton en la lista de Fran", !(await p.locator("main").getByRole("button", { name: "Agregar un deseo" }).count()))
  await p.getByRole("button", { name: "La mía" }).click(); await settle(p); await shot(p, "16b-wishlist-cta"); await fromButton(p, "Agregar un deseo", "16c-cta-medio"); await p.getByRole("heading", { name: "Nuevo deseo" }).waitFor(); await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p); ok("el boton vuelve", await p.locator("main").getByRole("button", { name: "Agregar un deseo" }).locator("span").count() === 2); await shot(p, "16d-cta-vuelve")
  await p.getByRole("button", { name: "Compras", exact: true }).click(); await settle(p); await fromButton(p, "Agregar a la lista"); await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p)
  await p.getByRole("button", { name: "Inicio", exact: true }).click(); await settle(p); await fromButton(p, "Agregar a la lista", "16e-cta-inicio"); await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p)
})
await step("compras", async () => {
  await p.getByRole("button", { name: "Compras", exact: true }).click(); await settle(p)
  for (const [n, x] of [["Sartén", "24,50"], ["Lámpara", "40"]]) { await p.getByRole("button", { name: "Agregar compra" }).click(); await p.getByLabel("Nombre", { exact: true }).fill(n); await p.getByLabel(/Precio/).fill(x); await p.getByRole("button", { name: "Guardar" }).click(); await settle(p) }
  ok("total 64,50", /64,50/.test(await p.locator("main").textContent())); await p.getByRole("checkbox", { name: /Sartén/ }).click(); await settle(p); await settle(p); ok("comprado", await p.getByRole("heading", { name: "Comprado" }).count() === 1); await shot(p, "18-compras")
})
await step("ia deseo", async () => {
  await p.getByRole("button", { name: "Wishlist", exact: true }).click(); await settle(p); await p.getByRole("button", { name: "Agregar deseo" }).click(); await p.getByLabel("Nombre", { exact: true }).fill("auriculares para correr baratos")
  await p.getByRole("button", { name: "Buscar opciones con IA" }).click(); await p.getByText("Buscando en tiendas").waitFor(); await shot(p, "40-ia-buscando"); await p.getByText("Modelo A").waitFor(); await settle(p); await shot(p, "41-ia-opciones")
  await p.getByText("Modelo B").click(); ok("nombre corto", await p.getByLabel("Nombre", { exact: true }).inputValue() === "Modelo B"); await p.getByText("Modelo C").click(); await p.getByText("Modelo C").first().click(); await settle(p); await shot(p, "42-ia-elegido"); ok("tactiles ia", !(await small(p)).length, await small(p))
  await p.getByRole("button", { name: "Guardar" }).click(); await settle(p); const i = Object.values((await db(p))["couples/c1/config/wishlist"].items).find((x) => x.name === "Modelo B"); ok("guarda la sugerencia elegida", i?.links.length === 1 && i.links[0].price === 30.5 && !!i.links[0].image, JSON.stringify(i))
  await p.getByRole("button", { name: "Agregar deseo" }).click(); await p.getByLabel("Nombre", { exact: true }).fill("falla"); await p.getByRole("button", { name: "Buscar opciones con IA" }).click(); await p.getByText("no respondió").waitFor(); ok("error con reintento", true); await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p)
})
await step("ia plan", async () => {
  await p.getByRole("button", { name: "Planes", exact: true }).click(); await p.getByRole("button", { name: "Agregar plan" }).click(); await p.getByLabel("Nombre del plan").fill("algo romántico"); await p.getByRole("button", { name: "Armar el plan con IA" }).click(); await p.getByText("¿En qué ciudad?").waitFor(); await settle(p); await shot(p, "43-ia-pregunta")
  await p.getByRole("button", { name: "Barcelona" }).click(); await p.getByText("Cena con jazz").click(); await settle(p); await shot(p, "44-ia-planes"); ok("avisa si no hubo internet", await p.getByText("no pude buscar en internet").count() === 1)
  const photos = p.getByRole("region", { name: "Foto del plan" }); const tile = (n) => photos.getByRole("button", { name: `Foto ${n}`, exact: true }); const on = () => photos.locator("[aria-pressed=true] img").getAttribute("src")
  await tile(3).waitFor(); ok("descarta la rota y elige la primera", await photos.getByRole("button", { name: /^Foto/ }).count() === 3 && /jazz\//.test(await on()), await on())
  await tile(2).click(); ok("cambia de foto", /jazz2/.test(await on())); await p.getByLabel("Buscar fotos").fill("nada"); await p.getByLabel("Buscar fotos").press("Enter"); await p.getByText("No encontré fotos").waitFor(); await p.getByLabel("Buscar fotos").fill("ocupado"); await p.getByLabel("Buscar fotos").press("Enter"); await p.getByText("Probá en un minuto").waitFor(); ok("tarjeta muestra la foto elegida", /jazz2/.test(await p.getByRole("button", { name: /Cena con jazz/ }).locator("img").getAttribute("src")))
  await p.getByLabel("Buscar fotos").fill("jazz"); await p.getByLabel("Buscar fotos").press("Enter"); await tile(5).waitFor(); ok("buscar suma fotos y respeta la elegida", /jazz2/.test(await on())); await photos.scrollIntoViewIfNeeded(); await settle(p); await shot(p, "44b-fotos"); ok("tactiles fotos", !(await small(p)).length, await small(p))
  await tile(1).click(); ok("elige una buscada", /busca1/.test(await on()))
  ok("respuesta enviada", sent.at(-1).turns.join("|") === "algo romántico|Barcelona")
  ok("completa fecha, hora y lugar", await p.getByLabel("Día").inputValue() === "2026-12-26" && await p.getByLabel(/Hora/).inputValue() === "21:00" && /Jamboree/.test(await p.getByLabel("Lugar").inputValue()))
  await p.getByRole("button", { name: "Guardar" }).click(); await settle(p); const e = Object.values(await db(p)).find((v) => v.name === "Cena con jazz"); ok("plan de la ia guardado", e?.status === "confirmed" && e.link === "https://www.jamboree.test/jazz" && /busca1/.test(e.photoUrl), JSON.stringify(e))
})
await step("ajustes", async () => {
  await p.getByRole("button", { name: "Inicio", exact: true }).click(); await p.evaluate(() => scrollTo(0, 0)); await settle(p); ok("bienvenida", await p.getByRole("heading", { name: "Bienvenido, Dani" }).count() === 1)
  const r = p.evaluate(() => new Promise((d) => { const o = []; const t0 = performance.now(); const f = () => { const e = document.querySelector("[aria-label=Ajustes][role=dialog]"); if (e) o.push(getComputedStyle(e).clipPath); performance.now() - t0 < 900 ? requestAnimationFrame(f) : d(o) }; f() }))
  await p.getByRole("button", { name: "Ajustes" }).click(); const c = await r; ok("onda", new Set(c).size > 15, c.filter((_, i) => i % 12 === 0).join(" > ")); await settle(p); await shot(p, "45-ajustes"); ok("tactiles ajustes", !(await small(p)).length, await small(p))
  await p.getByLabel("Tu ciudad").fill("Barcelona"); await p.getByLabel("Ropa").fill("M"); await p.getByLabel("Gustos").fill("Verde"); await p.getByLabel("Cómo te llamás").fill("Daniel"); await p.getByLabel("Ropa").focus(); await settle(p); const d = await db(p); ok("ajustes guardados", JSON.stringify(d["couples/c1/config/about"]) === '{"dani":{"city":"Barcelona","clothes":"M","likes":"Verde"}}' && d["couples/c1"].memberNames.dani === "Daniel", JSON.stringify(d["couples/c1/config/about"]))
  const chooser = p.waitForEvent("filechooser"); await p.getByRole("button", { name: "Cambiar foto de perfil" }).click(); await (await chooser).setFiles({ name: "yo.jpg", mimeType: "image/jpeg", buffer: await pic("https://picsum.photos/seed/yo/600") }); await p.getByText("Foto de perfil cambiada").waitFor(); ok("foto de perfil", /subida/.test((await db(p))["couples/c1"].memberPhotos.dani) && /fran/.test((await db(p))["couples/c1"].memberPhotos.fran) && sent.some((x) => x.subida === "couple-goals/c1/profile")); await settle(p); await shot(p, "45b-foto-perfil")
  await p.getByRole("button", { name: "Cerrar ajustes" }).click(); await p.waitForTimeout(220); await shot(p, "46-onda-medio"); await p.getByRole("dialog").waitFor({ state: "detached" }); ok("nombre nuevo", await p.getByRole("heading", { name: "Bienvenido, Daniel" }).count() === 1)
})
await step("final", async () => {
  await p.getByRole("button", { name: "Inicio", exact: true }).click(); await settle(p); await shot(p, "19-inicio-lleno", true)
  await p.getByRole("button", { name: /20 dic, 1 plan/ }).click(); await settle(p); await p.locator("section").last().scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, 1e5)); await shot(p, "20-calendario")
  await p.getByRole("button", { name: /Próximo encuentro/ }).first().click(); await settle(p); await shot(p, "21-encuentro"); await p.getByRole("button", { name: "Cerrar" }).click(); await settle(p)
  await p.evaluate(() => scrollTo(0, 0)); await p.getByRole("button", { name: "Ajustes" }).click(); await settle(p); await shot(p, "22-ajustes", true); await p.getByRole("button", { name: "Cerrar sesión" }).click(); await p.getByText("Entrar con Google").waitFor(); await settle(p); await shot(p, "23-login"); const t0 = Date.now(); await p.getByRole("button", { name: "Entrar con Google" }).click(); await p.getByRole("heading", { name: /Bienvenido/ }).waitFor(); ok("login sin trabarse (imitando Safari)", Date.now() - t0 < 4000, Date.now() - t0 + " ms")
})
const extra = [["vacio", 390, 844, { empty: 1 }], ["chico", 320, 568, {}], ["ancho", 1280, 800, {}], ["argentina", 390, 844, { tz: "America/Argentina/Buenos_Aires", rm: "reduce" }]]
await Promise.all(extra.map(async ([n, w, h, o]) => { try { const q = await ctx(w, h, o); await settle(q); ok("sin desborde " + n, await overflow(q) <= 0, await overflow(q)); await shot(q, "30-" + n, n === "vacio"); if (n === "argentina") ok("fecha en Argentina", /20 dic/.test(await q.locator("article").textContent())); await q.goto(B + "/dashboard?v=planes"); await settle(q); ok("sin desborde planes " + n, await overflow(q) <= 0); await shot(q, "31-" + n + "-planes"); await q.goto(B + "/activity/d1"); await q.getByRole("dialog").waitFor(); await q.getByRole("button", { name: "Cerrar" }).click(); await settle(q); ok("link de notificacion " + n, !(await q.getByRole("dialog").count())) } catch (e) { if (n === "vacio" && /dialog/.test(e.message)) return; fails++; console.log("FAIL", n, e.message.slice(0, 250)) } }))
console.log("errores de consola:", [...new Set(errors)]); console.log("fallos:", fails); await b.close(); process.exit(fails ? 1 : 0)
