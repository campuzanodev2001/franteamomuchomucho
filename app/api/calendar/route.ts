import { NextRequest } from "next/server"

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1")
const compact = (s: string) => s.replace(/[-:]/g, "")

/**
 * iPhone abre la hoja "Añadir a Calendario" al navegar a un text/calendar; con
 * una descarga por blob no lo hace. Las horas van sin zona: son hora local.
 */
export function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams
  const id = q.get("id"), name = q.get("name"), date = q.get("date")
  const time = q.get("time"), place = q.get("place")
  if (!id || !name || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") || (time && !/^\d{2}:\d{2}$/.test(time)))
    return new Response("Faltan datos del plan", { status: 400 })

  const start = new Date(`${date}T${time || "00:00"}:00Z`)
  const end = new Date(start.getTime() + (time ? 2 : 24) * 36e5)
  const stamp = (d: Date) => compact(d.toISOString().slice(0, time ? 19 : 10))
  const type = time ? "" : ";VALUE=DATE"

  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Soulies//ES", "BEGIN:VEVENT",
    `UID:${esc(id)}@nuestros-planes`,
    `DTSTAMP:${compact(new Date().toISOString().slice(0, 19))}Z`,
    `DTSTART${type}:${stamp(start)}`,
    `DTEND${type}:${stamp(end)}`,
    `SUMMARY:${esc(name)}`,
    ...(place ? [`LOCATION:${esc(place)}`] : []),
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n")

  return new Response(ics, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="plan.ics"' },
  })
}
