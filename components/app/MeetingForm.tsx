"use client"

import { Timestamp } from "firebase/firestore"
import { useState } from "react"
import { toast } from "sonner"
import { localKey } from "@/lib/dates"
import { deleteCountdown, setCountdown } from "@/lib/firestore/config"
import type { NotificationEvent } from "@/lib/notifications"
import { field, Label, Sheet } from "./Sheet"

export function MeetingForm({ current, coupleId, uid, onClose, notify }: {
  current: Date | null; coupleId: string; uid: string; onClose: () => void; notify: (e: NotificationEvent) => void
}) {
  const [day, setDay] = useState(current ? localKey(current) : "")
  const [time, setTime] = useState(current ? current.toTimeString().slice(0, 5) : "12:00")

  async function run(action: () => Promise<void>, event: NotificationEvent | null) {
    try {
      await action()
      if (event) notify(event)
      onClose()
    } catch { toast.error("No se pudo guardar la fecha") }
  }

  return (
    <Sheet title="Próximo encuentro" onClose={onClose} disabled={!day || !time}
      onSave={() => run(() => setCountdown(coupleId, uid, Timestamp.fromDate(new Date(`${day}T${time}`))), current ? null : "countdown_created")}>
      <div className="flex gap-3">
        <Label text="Día"><input type="date" value={day} min={localKey(new Date())} onChange={(e) => setDay(e.target.value)} className={field} /></Label>
        <Label text="Hora"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} /></Label>
      </div>
      {current && <button type="button" onClick={() => run(() => deleteCountdown(coupleId), "countdown_deleted")} className="min-h-12 w-full font-semibold text-error">Quitar la fecha</button>}
    </Sheet>
  )
}
