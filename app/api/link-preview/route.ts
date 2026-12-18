import { NextRequest, NextResponse } from "next/server"
import { fetchPreview } from "@/lib/fetchPreview"

export const maxDuration = 20

const isPrivate = (host: string) =>
  host === "localhost" || host.endsWith(".local") || host.includes(":") || /^\d+(\.\d+){3}$/.test(host)

export async function POST(req: NextRequest) {
  let url: URL
  try {
    url = new URL((await req.json()).url)
    if (!/^https?:$/.test(url.protocol) || isPrivate(url.hostname)) throw new Error()
  } catch {
    return NextResponse.json({ error: "Ese link no es válido" }, { status: 400 })
  }

  const { title, image, price, store, blocked } = await fetchPreview(url.href)
  return NextResponse.json({ title, image, price, store, blocked })
}
