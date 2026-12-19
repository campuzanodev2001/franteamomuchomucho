/** Sesiones ya comprobadas, para no preguntarle a Firebase en cada frase. */
const known = new Map<string, { uid: string; until: number }>()
const uses = new Map<string, number[]>()
const HOUR = 36e5

/** Quién llama, según su sesión de Firebase; null si no entró a la app. */
export async function sessionUid(req: Request): Promise<string | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "")
  if (!token) return null
  const seen = known.get(token)
  if (seen && seen.until > Date.now()) return seen.uid
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: token }), signal: AbortSignal.timeout(6_000),
  })
  if (!res.ok) return null
  const uid: string | undefined = (await res.json()).users?.[0]?.localId
  if (!uid) return null
  if (known.size > 200) known.clear()
  known.set(token, { uid, until: Date.now() + 5 * 60_000 })
  return uid
}

/** Tope por persona y por hora. Vive en la memoria del servidor: frena el abuso, no es una cuenta exacta. */
export function withinLimit(uid: string, perHour: number): boolean {
  const recent = (uses.get(uid) ?? []).filter((t) => t > Date.now() - HOUR)
  if (recent.length >= perHour) return false
  uses.set(uid, [...recent, Date.now()])
  return true
}
