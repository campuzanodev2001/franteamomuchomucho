"use client"

import { Camera } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Photo } from "./shapes"

export function PhotoField({ current, onFile }: { current?: string | null; onFile: (f: File) => void }) {
  const [preview, setPreview] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  const src = preview ?? current

  function pick(file?: File) {
    if (!file) return
    if (!file.type.startsWith("image/")) return void toast.error("Ese archivo no es una imagen")
    setPreview(URL.createObjectURL(file))
    onFile(file)
  }

  return (
    <div>
      <button type="button" onClick={() => input.current?.click()} aria-label={src ? "Cambiar foto" : "Agregar foto"}
        className="flex w-full items-center gap-4 rounded-[28px] bg-soft p-3 text-left font-semibold text-brand">
        <span className="w-24 shrink-0">
          {src ? <Photo key={src} url={src} radius={20} /> : <span className="grid aspect-square place-items-center rounded-[20px] bg-tint"><Camera /></span>}
        </span>
        {src ? "Cambiar foto" : "Agregar foto"}
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = "" }} />
    </div>
  )
}
