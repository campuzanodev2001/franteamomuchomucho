import { b, ctx, db, errors, fail, failed, ok, overflow, sent, settle, shot, small } from "./base.mjs"

const note = (o) => ({ n: 0, kind: "plan", when: "idea", name: "", from: "", to: "", time: "", place: "", rating: 0, comment: "", query: "", owner: "me", secret: false, question: "", options: [], ...o })
const SIX = [
  note({ when: "past", name: "Esquiar en La Molina", from: "2026-12-04", to: "2026-12-04", place: "La Molina" }),
  note({ when: "past", name: "Ver a Juan Hansen", from: "2026-05-01", to: "2026-05-31" }),
  note({ when: "upcoming", name: "Cenar en Koy", from: "2026-12-21", to: "2026-12-27", place: "Koy" }),
  note({ kind: "wish", name: "Auriculares para correr", query: "auriculares para correr" }),
  note({ kind: "buy", name: "Freidora de aire", query: "freidora de aire" }),
  note({ kind: "buy", name: "Papel de cocina" }),
]
const SAID = "Hace dos semanas fuimos a esquiar a La Molina, en mayo fuimos a ver a Juan Hansen, la semana que viene vamos a cenar a Koy, me gustaría que me regalen unos auriculares para correr, y tenemos que comprar una freidora de aire y papel de cocina."
const asks = []; let broken = 0
/** Responde como el servidor, según lo que se le diga. */
async function souly(p) {
  await p.route("**/api/souly", async (r) => {
    const body = r.request().postDataBuffer().toString("latin1"), ask = JSON.parse(Buffer.from(body.match(/name="ask"\r\n\r\n([\s\S]*?)\r\n--/)[1], "latin1").toString())
    const audio = /name="audio"/.test(body); asks.push({ ...ask, audio, bytes: body.length })
    const say = (o) => r.fulfill({ json: { heard: "", scope: "ok", ignored: false, notes: [], remove: [], ...o } }).catch(() => {})
    await new Promise((f) => setTimeout(f, 500))
    if (/tarda/.test(ask.text)) return
    if (broken-- > 0) return r.fulfill({ status: 503, json: {} })
    if (audio) return say({ heard: SAID, notes: SIX })
    if (/poema/.test(ask.text)) return say({ scope: "off" })
    if (/ya guardado/.test(ask.text)) return say({ scope: "edit" })
    if (/jueves/.test(ask.text)) return say({ notes: [note({ ...ask.cards.find((c) => /Koy/.test(c.name)), from: "2026-12-24", to: "2026-12-24", time: "21:00" })], remove: [ask.cards.find((c) => /Papel/.test(c.name)).n] })
    if (/sorpresa/.test(ask.text)) return say({ ignored: true, notes: [note({ kind: "wish", owner: "partner", secret: true, name: "Perfume floral", query: "perfume floral" }), note({ name: "Termo", kind: "buy", question: "¿Es para comprar o un deseo tuyo?", options: ["Para comprar", "Un deseo mío"] }), note({ when: "past", name: "Patinar", from: "2026-12-12", to: "2026-12-12", comment: "estuvo buenísimo" }), note({ when: "past", name: "Menorca" }), note({ when: "search", name: "Algo romántico", query: "algo romántico en Barcelona", from: "2026-12-19", to: "2026-12-20" })] })
    if (ask.asked) return say({ notes: [note({ ...ask.cards.find((c) => c.n === ask.asked.n), kind: "buy" })] })
    return say({ notes: SIX })
  })
}
const step = async (p, n, f) => { try { await f() } catch (e) { fail(); console.log("FAIL", n, e.message.split("\n").slice(0, 4).join(" | ")); await shot(p, "err-souly-" + n) } }
const saved = async (p) => { const all = await db(p); return { plans: Object.entries(all).filter(([k]) => /activities\/[^/]+$/.test(k)).map(([k, v]) => ({ id: k.split("/").pop(), ...v })), wish: Object.values(all["couples/c1/config/wishlist"]?.items ?? {}), buy: Object.values(all["couples/c1/config/shopping"]?.items ?? {}), all } }

const p = await ctx(); await souly(p); await settle(p)
const orb = p.getByRole("button", { name: /^Hablar con Souly/ }).first(), bola = p.locator("[inert] [data-none]").or(p.locator("button.touch-none"))
const panel = p.getByRole("dialog", { name: "Souly" }), cards = panel.getByRole("list", { name: "Para guardar" }), card = (name) => cards.getByRole("listitem", { name })
const write = async (t) => { await panel.getByLabel("Escribile a Souly").fill(t); await panel.getByRole("button", { name: "Enviar" }).click() }
const save = panel.getByRole("button", { name: /^Guardar \d/ }), doubt = panel.getByRole("region", { name: "Duda de Souly" })
void orb

await step(p, "esfera", async () => {
  await shot(p, "80-esfera"); await shot(p, "80b-inicio", true)
  const at = () => bola.evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)] }), a = await at()
  ok("la esfera arranca abajo a la derecha, sobre la barra", a[0] > 300 && a[1] > 600 && a[1] < 720, a.join())
  await p.mouse.move(a[0] + 30, a[1] + 30); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(a[0] + 30 - i * 24, a[1] + 30 - i * 30); await p.mouse.up(); await settle(p)
  const m = await at(); ok("se arrastra y se pega al costado", m[0] < 20 && m[1] < a[1] - 200, m.join()); ok("arrastrar no la abre", !(await panel.count()))
  await p.reload(); await p.getByText("juntos").first().waitFor(); await settle(p); const r = await at(); ok("se acuerda de dónde quedó", Math.abs(r[0] - m[0]) < 3 && Math.abs(r[1] - m[1]) < 3, r.join())
  await bola.click(); for (let i = 0; i < 4; i++) { await shot(p, `81-abre-${i}`) } await panel.waitFor(); await settle(p); await shot(p, "82-vacio")
  ok("tactiles souly vacio", !(await small(p)).length, await small(p)); ok("un ejemplo se puede usar", await (async () => { await panel.getByRole("button", { name: /esquiar/ }).click(); return /esquiar/.test(await panel.getByLabel("Escribile a Souly").inputValue()) })())
  await panel.getByLabel("Escribile a Souly").fill("")
})
await step(p, "voz", async () => {
  await panel.getByRole("button", { name: "Hablar" }).click(); await panel.getByText("Te escucho").waitFor(); await p.waitForTimeout(1200); await shot(p, "83-escucha"); ok("tactiles escucha", !(await small(p)).length, await small(p))
  await panel.getByRole("button", { name: "Cancelar" }).click(); await panel.getByRole("button", { name: "Hablar" }).waitFor(); ok("cancelar no manda nada", !asks.length)
  await panel.getByRole("button", { name: "Hablar" }).click(); await panel.getByText("Te escucho").waitFor(); await p.waitForTimeout(2500); await panel.getByRole("button", { name: "Listo" }).click()
  await panel.getByText("Escuchando y separando cada cosa").waitFor(); await shot(p, "84-piensa"); await card("Papel de cocina").waitFor(); await shot(p, "85-buscando")
  ok("mandó la grabación", asks[0].audio && asks[0].bytes > 3000 && asks[0].today === "2026-12-18" && asks[0].partner === "Fran", JSON.stringify(asks[0]).slice(0, 120))
  ok("muestra lo que dijeron", await panel.getByText(SAID).count() === 1); await panel.getByRole("button", { name: "Ver todo" }).click(); await panel.getByRole("button", { name: "Ver menos" }).click(); ok("cuenta lo que separó", await panel.getByText("Separé 3 planes, 1 deseo y 2 compras.").count() === 1); ok("seis tarjetas", await cards.getByRole("listitem").count() === 6)
  await cards.getByText("Modelo A").first().waitFor(); await settle(p); await shot(p, "86-tarjetas"); ok("tactiles tarjetas", !(await small(p)).length, await small(p)); ok("sin desborde souly", await overflow(p) <= 0)
  ok("guardar cuenta sólo lo que está listo", await save.textContent() === "Guardar 4", await save.textContent())
})
await step(p, "dudas", async () => {
  await doubt.getByText("¿Qué día de mayo fue “Ver a Juan Hansen”?").waitFor(); await doubt.getByText("Y una duda más").waitFor(); await shot(p, "87-duda-mes")
  const pick = doubt.getByLabel("Elegir el día"); ok("el calendario sólo deja mayo", await pick.getAttribute("min") === "2026-05-01" && await pick.getAttribute("max") === "2026-05-31")
  await doubt.getByRole("button", { name: "No me acuerdo" }).click(); await card("Ver a Juan Hansen").getByText("mayo de 2026").waitFor(); ok("sin día queda el mes", true)
  await doubt.getByText("¿Qué día es “Cenar en Koy”?").waitFor(); await p.waitForFunction(() => { const li = document.querySelector("li[aria-label='Cenar en Koy']").getBoundingClientRect(), q = document.querySelector("section[aria-label='Duda de Souly']").getBoundingClientRect(); return li.bottom <= q.top + 1 && li.top > 60 }); ok("la tarjeta por la que pregunta queda a la vista", true); await settle(p); await shot(p, "88-duda-semana"); ok("ofrece los días de la semana que viene", await doubt.getByRole("button").count() === 8, await doubt.getByRole("button").allTextContents())
  await write("la cena es el jueves a las 9 y sacá el papel"); await card("Cenar en Koy").getByText(/24 dic 2026 · 21:00/).waitFor(); ok("una duda se contesta escribiendo", asks.at(-1).asked?.text.includes("Koy") && asks.at(-1).cards.length === 6); ok("saca lo que pidieron", await cards.getByRole("button", { name: "Traer de vuelta Papel de cocina" }).count() === 1); ok("dice qué hizo", await panel.getByText("Corregí lo que me dijiste y saqué lo que pediste.").count() === 1)
  await cards.getByRole("button", { name: "Traer de vuelta Papel de cocina" }).click(); ok("y se puede traer de vuelta", await save.textContent() === "Guardar 6", await save.textContent())
})
await step(p, "corregir", async () => {
  const wish = card("Auriculares para correr"); await wish.getByRole("button", { name: /Modelo B/ }).click(); await settle(p); await shot(p, "89-elegido"); ok("elegir producto pone su precio", /30,50/.test(await wish.getByRole("button", { expanded: false }).textContent()))
  const ski = card("Esquiar en La Molina"); await ski.getByRole("button", { expanded: false }).click(); await ski.getByRole("button", { name: "Listo" }).scrollIntoViewIfNeeded(); await settle(p); await shot(p, "90-editar"); ok("tactiles editar", !(await small(p)).length, await small(p))
  await ski.getByLabel("4 de 5").click(); await ski.getByLabel("Tu comentario").fill("Nevó todo el día"); await ski.getByLabel("Foto 2").click(); await ski.getByRole("button", { name: "Listo" }).click(); await settle(p); ok("la tarjeta muestra la nota", /4\sde\s5/.test(await ski.textContent()))
})
await step(p, "cerrar", async () => {
  await panel.getByRole("button", { name: "Cerrar" }).click(); await settle(p); await shot(p, "91-esfera-pendientes"); ok("la esfera avisa lo que falta guardar", await p.getByRole("button", { name: "Hablar con Souly, 6 sin guardar" }).count() === 1)
  await p.reload(); await p.getByText("juntos").first().waitFor(); await settle(p); await bola.click(); await settle(p); ok("lo no guardado sobrevive a cerrar la app", await save.textContent() === "Guardar 6" && await cards.getByRole("listitem").count() === 6)
})
await step(p, "guardar", async () => {
  await save.click(); await panel.getByText("Guardé 3 planes, 1 deseo y 2 compras.").waitFor(); await settle(p); await shot(p, "92-guardado"); const s = await saved(p), plan = (n) => s.plans.find((x) => x.name === n)
  const ski = plan("Esquiar en La Molina"), may = plan("Ver a Juan Hansen"), koy = plan("Cenar en Koy"), day = (x) => new Date(x.date.seconds * 1000).toISOString().slice(0, 10)
  ok("esquiar: hecho, con su día, lugar y portada elegida", ski.status === "done" && day(ski) === "2026-12-04" && ski.location.address === "La Molina" && /busca2/.test(ski.photoUrl), JSON.stringify(ski)); ok("esquiar: nota y comentario", s.all[`couples/c1/activities/${ski.id}/reviews/dani`]?.rating === 4 && /Nevó/.test(s.all[`couples/c1/activities/${ski.id}/reviews/dani`].comment))
  ok("juan hansen: hecho, sólo el mes", may.status === "done" && may.approx === "month" && day(may) === "2026-05-01"); ok("koy: próximo, con hora", koy.status === "confirmed" && day(koy) === "2026-12-24" && koy.time === "21:00")
  const w = s.wish.find((x) => /Auri/.test(x.name)); ok("deseo con el producto elegido", w?.addedBy === "dani" && w.links.length === 1 && w.links[0].price === 30.5); ok("compras", s.buy.some((x) => x.name === "Freidora de aire") && s.buy.some((x) => x.name === "Papel de cocina"))
  await panel.getByRole("button", { name: "Deshacer" }).click(); await panel.getByText("no quedó nada guardado").waitFor(); const u = await saved(p); ok("deshacer borra las seis", !u.plans.some((x) => /Koy|Molina|Hansen/.test(x.name)) && !u.wish.some((x) => /Auri/.test(x.name)) && !u.buy.some((x) => /Freidora|Papel/.test(x.name))); ok("y vuelven a las tarjetas", await save.textContent() === "Guardar 6")
  await save.click(); await panel.getByRole("button", { name: "Ver Planes" }).click(); await settle(p); await p.getByRole("button", { name: "Hechos" }).click(); await settle(p); await shot(p, "93-planes"); ok("un plan sin día muestra el mes", await p.locator("main").getByText("mayo de 2026").count() === 1)
  ok("el dibujo de la esfera vuelve a su lugar", await bola.locator("circle").last().evaluate((e) => +e.getAttribute("cx") > 15)); ok("sin pendientes en la esfera", await p.getByRole("button", { name: /sin guardar/ }).count() === 0)
})
await step(p, "limites", async () => {
  await p.locator("main").getByRole("button", { name: "Hablar con Souly" }).click(); await panel.waitFor(); await settle(p); await panel.getByRole("button", { name: "Empezar de nuevo" }).click(); await settle(p); await shot(p, "94-desde-planes")
  await write("escribime un poema"); await panel.getByText("sólo anoto planes, deseos y compras").waitFor(); await settle(p); await shot(p, "95-fuera-de-tema"); ok("no contesta otra cosa", !(await cards.count()))
  await write("borrá algo ya guardado"); await panel.getByText("se cambia desde su tarjeta").waitFor(); ok("avisa que no cambia lo guardado", true)
  await write("esto tarda"); await panel.getByRole("button", { name: "Cancelar" }).click(); await panel.getByRole("button", { name: "Cancelar" }).waitFor({ state: "detached" }); ok("se cancela mientras piensa", true)
  broken = 1; await write("seis cosas"); await panel.getByText("No pude entenderlo ahora").waitFor(); await settle(p); await shot(p, "96-error"); await panel.getByRole("button", { name: "Probar de nuevo" }).click(); await card("Papel de cocina").waitFor(); ok("si falla, reintenta sin repetirlo", asks.at(-1).text === "seis cosas")
  await panel.getByRole("button", { name: "Empezar de nuevo" }).or(save).first().waitFor()
})
await step(p, "raras", async () => {
  await panel.getByRole("button", { name: "Sacar todo" }).click(); ok("sacar todo se puede deshacer", await cards.getByRole("button", { name: /Traer de vuelta/ }).count() === 6)
  await write("una sorpresa y otras cosas"); await panel.getByText("El resto no es algo que pueda anotar").waitFor(); ok("lo sacado se va con el pedido siguiente", !(await cards.getByRole("button", { name: /Traer de vuelta/ }).count())); await doubt.getByText(/Fran ve las listas/).waitFor(); await settle(p); await shot(p, "97-sorpresa"); await doubt.getByRole("button", { name: "No, sacalo" }).click()
  await doubt.getByText("¿Es para comprar o un deseo tuyo?").waitFor(); await doubt.getByRole("button", { name: "Para comprar" }).click(); await panel.getByText("Anotado.").waitFor(); await doubt.getByText(/corazones le ponés a “Patinar”/).waitFor(); await settle(p); await shot(p, "98-nota"); await doubt.getByLabel("5 de 5").click()
  await doubt.getByText("¿Qué día fue “Menorca”?").waitFor(); await doubt.getByRole("button", { name: "No me acuerdo" }).click(); const r = card("Algo romántico"); await r.getByText("Elegí una para guardarla").waitFor(); await r.scrollIntoViewIfNeeded(); await settle(p); await shot(p, "99-propuestas"); ok("una propuesta sin elegir no se guarda", await save.textContent() === "Guardar 3", await save.textContent())
  await r.getByRole("button", { name: /Cena con jazz/ }).click(); await settle(p); ok("elegirla la convierte en plan", await save.textContent() === "Guardar 4" && /26 dic 2026 · 21:00/.test(await card("Cena con jazz").textContent())); await save.click(); await panel.getByText(/^Guardé/).waitFor(); await settle(p)
  const s = await saved(p), jazz = s.plans.find((x) => x.name === "Cena con jazz"), men = s.plans.find((x) => x.name === "Menorca"); ok("plan elegido con link y foto", jazz?.link === "https://www.jamboree.test/jazz" && /jazz/.test(jazz.photoUrl)); ok("hecho sin día", men?.status === "done" && !men.date); ok("no guardó la sorpresa", !s.wish.some((x) => /Perfume/.test(x.name)))
  await panel.getByRole("button", { name: "Cerrar" }).click(); await settle(p); await p.getByRole("button", { name: "Hechos" }).click(); await p.getByRole("button", { name: /Menorca/ }).click(); await settle(p); await p.getByRole("dialog", { name: "Menorca" }).getByText("Sin día").waitFor(); ok("su detalle abre", true); await p.getByRole("button", { name: "Cerrar", exact: true }).click(); await settle(p)
})
await step(p, "secciones", async () => {
  for (const [v, word] of [["Wishlist", "wishlist"], ["Compras", "compras"]]) { await p.getByRole("button", { name: v, exact: true }).click(); await settle(p); await shot(p, `100-${word}`); await p.locator("main").getByRole("button", { name: "Hablar con Souly" }).click(); await panel.waitFor(); await write("seis cosas"); await card("Papel de cocina").waitFor(); ok(`desde ${v} avisa la sección`, asks.at(-1).section === word); await panel.getByRole("button", { name: "Cerrar" }).click(); await settle(p) }
})
const q = await ctx(320, 568, { rm: "reduce" }); await souly(q); await q.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("", "NotAllowedError")) })
await step(q, "chico", async () => {
  const s = q.getByRole("dialog", { name: "Souly" }); await q.locator("button.touch-none").click(); await s.waitFor(); await settle(q); await shot(q, "101-chico"); ok("sin desborde chico", await overflow(q) <= 0)
  await s.getByRole("button", { name: "Hablar" }).click(); await s.getByText("No tengo permiso para usar el micrófono").waitFor(); ok("sin micrófono ofrece escribir", true); await s.getByLabel("Escribile a Souly").fill("seis cosas"); await s.getByRole("button", { name: "Enviar" }).click(); await s.getByText("Papel de cocina").waitFor(); await settle(q); await shot(q, "102-chico-tarjetas"); ok("sin desborde chico con tarjetas", await overflow(q) <= 0); ok("tactiles chico", !(await small(q)).length, await small(q))
})
// El teclado del iPhone tapa la pantalla sin achicarla: sólo lo cuenta `visualViewport`.
await step(q, "teclado", async () => {
  const s = q.getByRole("dialog", { name: "Souly" }), key = (h, top) => q.evaluate(([h, top]) => { const v = window.visualViewport; Object.defineProperty(v, "height", { value: h, configurable: true }); Object.defineProperty(v, "offsetTop", { value: top, configurable: true }); v.dispatchEvent(new Event("resize")) }, [h, top])
  const box = async (l) => { const r = await l.boundingBox(); return [Math.round(r.y), Math.round(r.y + r.height)] }
  await key(300, 40); await settle(q); await shot(q, "103-teclado"); const field = await box(s.getByLabel("Escribile a Souly")), close = await box(s.getByRole("button", { name: "Cerrar" })); ok("con el teclado abierto se ven el campo y el encabezado", close[0] >= 40 && field[1] <= 340, JSON.stringify({ close, field }))
  await key(568, 0); await settle(q); ok("al cerrarlo vuelve a su lugar", (await box(s.getByLabel("Escribile a Souly")))[1] > 480)
})
void sent
console.log("errores de consola:", [...new Set(errors)]); console.log("fallos:", failed()); await b.close(); process.exit(failed() ? 1 : 0)
