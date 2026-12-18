"use client"

import { Camera, Search } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { useGoodPhotos } from "@/lib/hooks/useGoodPhotos"
import { Photo, Shape } from "./shapes"
import { Chosen, field } from "./Sheet"

/** Una tira para elegir: la del plan, las que trajo la IA, las que se busquen o una propia. */
export function PhotoPicker({ options, current, selected, file, about, onSelect, onFile, onFound, onNone }: {
  options: string[]; current?: string; selected: string; file: File | null
  /** Busca solo al abrir, con el nombre y el lugar del plan. */
  about?: { name: string; place: string }
  /** Dejarlo sin portada. Si falta, no se ofrece. */
  onNone?: () => void
  onSelect: (url: string) => void; onFile: (f: File) => void; onFound: (urls: string[]) => void
}) {
  const { photos, checking } = useGoodPhotos(options)
  const [query, setQuery] = useState("")
  const [state, setState] = useState<"idle" | "busy" | "none" | "error">(about ? "busy" : "idle")
  const input = useRef<HTMLInputElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const own = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file])
  useEffect(() => () => { if (own) URL.revokeObjectURL(own) }, [own])
  // La foto que ya tenía el plan se muestra aunque sea chica.
  const tiles = current && !photos.includes(current) ? [current, ...photos] : photos

  function pick(f?: File) {
    if (!f) return
    if (!f.type.startsWith("image/")) return void toast.error("Ese archivo no es una imagen")
    onFile(f)
    strip.current?.scrollTo({ left: 0, behavior: "smooth" })
  }

  async function find(params: Record<string, string>) {
    try {
      const res = await fetch(`/api/photos?${new URLSearchParams(params)}`)
      if (!res.ok) return setState("error")
      const { images } = (await res.json()) as { images?: string[] }
      if (!images?.length) return setState("none")
      onFound(images)
      setState("idle")
      strip.current?.scrollTo({ left: 0, behavior: "smooth" })
    } catch { setState("error") }
  }
  function search() {
    const q = query.trim()
    if (!q || state === "busy") return
    setState("busy")
    void find({ q })
  }
  const first = useRef(about)
  useEffect(() => {
    if (first.current) void find({ q: first.current.name, place: first.current.place })
    first.current = undefined
    // Sólo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tile = "w-[42%] shrink-0 snap-start"
  return (
    <section aria-label="Foto del plan">
      <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
        <p className="font-semibold">{tiles.length > 1 ? "Elegí la portada" : "Portada"}</p>
        {onNone && (tiles.length > 0 || own) && (
          <button type="button" aria-pressed={!file && !selected} onClick={onNone} className="-mr-1 inline-flex min-h-11 items-center gap-2 px-1 font-semibold text-brand">
            <Shape lived={!file && !selected} size={22} fill={!file && !selected ? "#5b2be0" : "#ffffff"} stroke="#5b2be0" /> Sin portada
          </button>
        )}
      </div>
      <div ref={strip} className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5">
        {own && <span className={`relative ${tile}`}><Photo key={own} url={own} radius={22} /><Chosen on /></span>}
        {tiles.map((url, i) => (
          <button key={url} type="button" aria-pressed={!file && selected === url} aria-label={`Foto ${i + 1}`} data-press="card" onClick={() => onSelect(url)} className={`relative ${tile}`}>
            <Photo url={url} radius={22} /><Chosen on={!file && selected === url} />
          </button>
        ))}
        {(checking || state === "busy") && !tiles.length && <span className={`${tile} aspect-square animate-pulse rounded-[22px] bg-tint`} />}
        <button type="button" onClick={() => input.current?.click()} className={`${tile} grid aspect-square place-content-center justify-items-center gap-2 rounded-[22px] bg-soft font-semibold text-brand`}>
          <Camera /> Subir una
        </button>
      </div>
      <div className="relative mt-3">
        <input value={query} onChange={(e) => { setQuery(e.target.value); setState("idle") }} maxLength={80} enterKeyHint="search" aria-label="Buscar fotos"
          placeholder="Buscar otras fotos" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search() } }} className={`${field} pr-13`} />
        <button type="button" onClick={search} disabled={!query.trim() || state === "busy"} aria-label="Buscar" className="absolute inset-y-1 right-1 grid w-11 place-items-center text-brand disabled:opacity-40"><Search size={20} /></button>
      </div>
      <p aria-live="polite" className="text-sm text-mute">{state !== "idle" && <span className="mt-2 block">{{ busy: "Buscando fotos…", none: "No encontré fotos. Probá con una o dos palabras.", error: "El banco de fotos está ocupado. Probá en un minuto." }[state]}</span>}</p>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = "" }} />
    </section>
  )
}
