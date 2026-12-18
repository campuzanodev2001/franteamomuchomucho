import { NextRequest, NextResponse } from "next/server"
import { photosPaused, searchPhotos } from "@/lib/photos"

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? ""
  if (!q || q.length > 80) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 })
  const images = await searchPhotos(q)
  return NextResponse.json({ images }, { status: !images.length && photosPaused() ? 503 : 200 })
}
