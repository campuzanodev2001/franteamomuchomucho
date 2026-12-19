import { Timestamp } from "@firebase/firestore"
export { Timestamp }
const DEL = { __del: true }, NOW = { __now: true }
export const deleteField = () => DEL, serverTimestamp = () => NOW
const D = (s: string) => Timestamp.fromDate(new Date(s + "T00:00:00Z"))
const pic = (s: string) => `https://picsum.photos/seed/${s}/900/${s.length % 2 ? 900 : 1300}`
const empty = typeof location !== "undefined" && new URLSearchParams(location.search).has("empty") || typeof localStorage !== "undefined" && !!localStorage.getItem("empty")
const C = "couples/c1"
const db = new Map<string, any>(Object.entries({
  "users/dani": { uid: "dani", displayName: "Dani", photoURL: "https://picsum.photos/seed/dani/200", coupleId: "c1" },
  [C]: { members: ["dani", "fran"], memberNames: { dani: "Dani", fran: "Fran" }, memberPhotos: { dani: "https://picsum.photos/seed/dani/200", fran: "https://picsum.photos/seed/fran/200" } },
  ...(empty ? {} : {
  [`${C}/config/countdown`]: { targetDate: Timestamp.fromDate(new Date("2026-12-27T12:00:00")) },
  [`${C}/activities/a1`]: { name: "Cena en el puerto", photoUrl: pic("puerto"), importance: "medium", status: "confirmed", date: D("2026-12-20"), time: "21:00", location: { address: "Moll de la Barceloneta, 1, Barcelona", lat: 41.38, lng: 2.18 }, createdAt: D("2026-12-01") },
  [`${C}/activities/a2`]: { name: "Excursión a Montserrat con la familia de Fran y todos los primos", photoUrl: pic("monte"), importance: "low", status: "confirmed", date: D("2027-01-09"), time: "", createdAt: D("2026-12-02") },
  [`${C}/activities/a3`]: { name: "Patinar sobre hielo", photoUrl: "", importance: "low", status: "confirmed", date: D("2026-12-12"), time: "18:00", createdAt: D("2026-12-02") },
  [`${C}/activities/i1`]: { name: "Ver la aurora boreal", photoUrl: pic("aurora"), importance: "urgent", status: "todo", createdAt: D("2026-11-02") },
  [`${C}/activities/i2`]: { name: "Clase de cerámica", photoUrl: "https://example.invalid/rota.jpg", importance: "low", status: "todo", createdAt: D("2026-11-03") },
  [`${C}/activities/d1`]: { name: "Picnic en el parque", photoUrl: pic("picnic"), importance: "low", status: "done", date: D("2026-12-05"), time: "13:00", completedAt: D("2026-12-06"), createdAt: D("2026-11-03") },
  [`${C}/activities/d1/reviews/dani`]: { rating: 5, comment: "Hermoso", author: "dani", authorName: "Dani" },
  [`${C}/activities/d1/reviews/fran`]: { rating: 4, comment: "Mucho viento, pero repetiría", author: "fran", authorName: "Fran" },
  [`${C}/activities/d1/gallery/g1`]: { url: pic("gal1"), uploadedBy: "dani" },
  [`${C}/activities/d1/gallery/g2`]: { url: pic("gal22"), uploadedBy: "fran" },
  [`${C}/activities/d2`]: { name: "Concierto", photoUrl: pic("concierto"), importance: "low", status: "done", completedAt: D("2026-10-10"), createdAt: D("2026-09-03") },
  [`${C}/activities/d2/reviews/fran`]: { rating: 3, comment: "", author: "fran", authorName: "Fran" },
  // Guardado con la versión vieja: los links no tienen nombre.
  [`${C}/config/shopping`]: { items: { s1: { id: "s1", name: "Silla de escritorio", photo: null, price: null, addedBy: "fran", createdAt: 1, boughtBy: null, links: ["a", "b", "c", "d", "e"].map((x, i) => ({ url: `https://silla.test/${x}`, store: "Silla", price: 80 + i, image: pic("silla" + x) })) } } },
  }),
}))
const subs = new Set<() => void>()
const resolve = (v: any): any => v === undefined ? (() => { throw new Error("undefined no permitido") })() : v === NOW ? Timestamp.now() : v instanceof Timestamp || v === null || typeof v !== "object" ? v : Array.isArray(v) ? v.map(resolve) : Object.fromEntries(Object.entries(v).filter(([, x]) => x !== DEL).map(([k, x]) => [k, resolve(x)]))
const commit = () => { if (typeof window !== "undefined") (window as any).__db = Object.fromEntries(db); subs.forEach((f) => f()) }
const plainObj = (x: any) => x && typeof x === "object" && !Array.isArray(x) && !(x instanceof Timestamp)
const merge = (a: any, b: any): any => { const o = { ...a }; for (const k in b) o[k] = plainObj(b[k]) && plainObj(o[k]) ? merge(o[k], b[k]) : b[k]; return o }
export const getFirestore = () => ({}), initializeFirestore = () => ({})
// Como la de verdad: un documento de una colección, sin nombre, recibe uno nuevo.
export const doc = (a: any, ...p: string[]) => ({ path: [a.path, ...(a.col && !p.length ? ["n" + Math.random().toString(36).slice(2, 8)] : p)].filter(Boolean).join("/"), get id() { return this.path.split("/").pop() } })
export const collection = (a: any, ...p: string[]) => ({ path: [a.path, ...p].filter(Boolean).join("/"), col: true })
export const query = (c: any) => c, orderBy = () => null, where = () => null, limit = () => null, arrayUnion = (...x: any[]) => x
const snapDoc = (path: string) => ({ id: path.split("/").pop(), exists: () => db.has(path), data: () => db.get(path) })
const snapCol = (path: string) => { const docs = [...db.keys()].filter((k) => k.startsWith(path + "/") && !k.slice(path.length + 1).includes("/")).map(snapDoc); return { docs, empty: !docs.length } }
export const onSnapshot = (r: any, f: any) => { const run = () => f(r.col ? snapCol(r.path) : snapDoc(r.path)); subs.add(run); setTimeout(() => { if (subs.has(run)) run() }, 0); return () => subs.delete(run) }
// Imita Safari 26.5: la segunda lectura seguida del mismo documento tarda 30 s.
const reads = new Map<string, number>()
export const getDoc = async (r: any) => { const last = reads.get(r.path) ?? -1e9; reads.set(r.path, performance.now()); if (performance.now() - last < 3000) await new Promise((f) => setTimeout(f, 30000)); return snapDoc(r.path) }
export const getDocs = async (r: any) => snapCol(r.path)
export const setDoc = async (r: any, v: any, o?: any) => { const x = resolve(v); db.set(r.path, o?.merge ? merge(db.get(r.path) ?? {}, x) : x); commit() }
export const addDoc = async (c: any, v: any) => { const id = "n" + Math.random().toString(36).slice(2, 8); db.set(`${c.path}/${id}`, resolve(v)); commit(); return { id } }
export const deleteDoc = async (r: any) => { db.delete(r.path); commit() }
export const updateDoc = async (r: any, v: any) => {
  if (!db.has(r.path)) throw new Error("no existe " + r.path)
  const d = structuredCloneish(db.get(r.path))
  for (const [k, raw] of Object.entries(v)) { const ks = k.split("."); let o = d; while (ks.length > 1) { const s = ks.shift()!; o = o[s] = { ...(o[s] ?? {}) } } if (raw === DEL) delete o[ks[0]]; else o[ks[0]] = resolve(raw) }
  db.set(r.path, d); commit()
}
const structuredCloneish = (x: any) => ({ ...x })
export const writeBatch = () => ({}), runTransaction = async () => {}
