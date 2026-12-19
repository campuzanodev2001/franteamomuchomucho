import { NextRequest, NextResponse } from "next/server"
import { sessionUid, withinLimit } from "@/lib/session"
import { understand, type SoulyAsk } from "@/lib/souly"

export const maxDuration = 60

const MAX_AUDIO = 4_000_000
const PER_HOUR = 60
const no = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Sólo para quien entró a la app, con tope por hora. Recibe un texto o una grabación. */
export async function POST(req: NextRequest) {
  const uid = await sessionUid(req).catch(() => null)
  if (!uid) return no("Hay que entrar a la app", 401)

  let ask: SoulyAsk
  try {
    const form = await req.formData()
    const file = form.get("audio")
    const { today, text, cards, asked, section, partner, names } = JSON.parse(String(form.get("ask")))
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Array.isArray(cards) || cards.length > 30 || JSON.stringify([cards, asked, section, partner, names]).length > 20_000) throw new Error()
    ask = { today, cards, asked, section, partner, names: Array.isArray(names) ? names.slice(0, 40).map((n) => String(n).slice(0, 60)) : [] }
    if (file instanceof File) {
      const mimeType = file.type.split(";")[0]
      if (!/^audio\/(mp4|webm|ogg|wav|aac|mpeg)$/.test(mimeType) || !file.size || file.size > MAX_AUDIO) throw new Error()
      ask.audio = { mimeType, data: Buffer.from(await file.arrayBuffer()).toString("base64") }
    } else {
      if (typeof text !== "string" || !text.trim() || text.length > 1500) throw new Error()
      ask.text = text.trim()
    }
  } catch {
    return no("Pedido inválido", 400)
  }

  if (!withinLimit(uid, PER_HOUR)) return no("Demasiados pedidos", 429)
  try {
    return NextResponse.json(await understand(ask))
  } catch (e) {
    console.error("[souly]", (e as Error).message)
    return no("Souly no está disponible", 503)
  }
}
