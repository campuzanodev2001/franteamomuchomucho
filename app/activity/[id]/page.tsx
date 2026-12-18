import { redirect } from "next/navigation"

/** Las notificaciones viejas apuntan acá. */
export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/dashboard?v=planes&plan=${encodeURIComponent((await params).id)}`)
}
