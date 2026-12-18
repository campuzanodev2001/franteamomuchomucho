import { NextRequest, NextResponse } from "next/server"
import { photosPaused } from "@/lib/photos"
import { findPhotos } from "@/lib/suggest"

export const maxDuration = 30

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? ""
  const place = req.nextUrl.searchParams.get("place")?.trim() ?? ""
  if (!q || q.length > 200 || place.length > 300) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 })
  const images = await findPhotos(q, place)
  return NextResponse.json({ images }, { status: !images.length && photosPaused() ? 503 : 200 })
}
