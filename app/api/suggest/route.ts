import { NextRequest, NextResponse } from "next/server"
import { suggestPlans, suggestProducts } from "@/lib/suggest"

export const maxDuration = 60

export async function POST(req: NextRequest) {
  const { kind, turns, about = {}, today, day = "", past = false, quick = false } = await req.json()
  if (!Array.isArray(turns) || !turns.length || turns.some((t) => typeof t !== "string" || t.length > 300) || !/^\d{4}-\d{2}-\d{2}$/.test(today))
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 })
  try {
    return NextResponse.json(kind === "plan" ? await suggestPlans(turns, about, today, day, past === true) : await suggestProducts(turns, about, quick === true))
  } catch (e) {
    console.error("[suggest]", (e as Error).message)
    return NextResponse.json({ error: "El asistente no está disponible" }, { status: 503 })
  }
}
