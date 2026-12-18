"use client"

import { useState } from "react"
import { toast } from "sonner"
import { setPlanPhoto } from "@/lib/firestore/activities"
import { copyHeroPhoto, uploadHeroPhoto } from "@/lib/firestore/gallery"
import type { Activity } from "@/lib/types"
import { PhotoPicker } from "./PhotoPicker"
import { Sheet } from "./Sheet"

/** El último cambio de cada plan: una subida que termina tarde no pisa lo que eligieron después. */
const last = new Map<string, symbol>()

/** Guarda la portada: una foto propia, la dirección de una, o vacío para sacarla. Lo que tarda sigue de fondo. */
export async function saveCover(coupleId: string, id: string, cover: File | string, quiet = false): Promise<void> {
  const turn = Symbol()
  last.set(id, turn)
  const set = async (url: string) => { if (last.get(id) === turn) await setPlanPhoto(coupleId, id, url) }
  if (typeof cover === "string") {
    await setPlanPhoto(coupleId, id, cover)
    // Copia propia, por si la web de origen borra la imagen. Si no se puede, queda la original.
    if (cover && !cover.includes("://res.cloudinary.com/")) copyHeroPhoto(coupleId, id, cover).then(set).catch(() => {})
    return
  }
  const upload = uploadHeroPhoto(coupleId, id, cover).then(set)
  const error = "El plan quedó guardado, pero la foto no subió"
  if (quiet) upload.catch(() => toast.error(error))
  else toast.promise(upload, { loading: "Subiendo la foto…", success: "Foto guardada", error })
}

/** Ponerle portada a un plan que se guardó sin una. */
export function CoverForm({ plan, photos, coupleId, onClose }: { plan: Activity; photos: string[]; coupleId: string; onClose: () => void }) {
  const [options, setOptions] = useState(photos)
  const [url, setUrl] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      await saveCover(coupleId, plan.id, file ?? url)
      onClose()
    } catch {
      toast.error("No se pudo guardar la portada. Probá de nuevo.")
      setBusy(false)
    }
  }

  return (
    <Sheet title="Agregar portada" onClose={onClose} onSave={save} disabled={busy || (!file && !url)}>
      <PhotoPicker options={options} selected={url} file={file} about={{ name: plan.name, place: plan.location?.address ?? "" }}
        onFile={(f) => { setFile(f); setUrl("") }} onSelect={(u) => { setUrl(u); setFile(null) }}
        onFound={(urls) => setOptions((now) => [...new Set([...urls, ...now])])} />
    </Sheet>
  )
}
