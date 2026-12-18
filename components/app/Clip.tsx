"use client"

import { useEffect, useRef, useState } from "react"
import { playable, still } from "@/lib/media"
import { PlayMark } from "./shapes"

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

/** Un video de la galería: se toca para reproducir o pausar, y se frena al pasar a otro. */
export function Clip({ url, active, dragged }: { url: string; active: boolean; /** El dedo se movió: no fue un toque. */ dragged: () => boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const [length, setLength] = useState(0)
  const [src, setSrc] = useState(url)
  const [failed, setFailed] = useState(false)
  const wanted = useRef(false)
  useEffect(() => { if (!active) video.current?.pause() }, [active])

  function toggle() {
    const el = video.current
    if (!el || dragged()) return
    wanted.current = el.paused
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  return (
    <div className="relative h-full w-full">
      <video ref={video} src={src} poster={still(url)} playsInline preload={active ? "metadata" : "none"} className="h-full w-full object-contain" onClick={toggle}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onLoadedMetadata={(e) => { setLength(e.currentTarget.duration); if (wanted.current) e.currentTarget.play().catch(() => {}) }}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        // Si el original no abre en este navegador, se pide la copia liviana.
        onError={() => (src === url ? setSrc(playable(url)) : setFailed(true))} />
      {!playing && !failed && <PlayMark size={76} />}
      {failed && <p role="alert" className="absolute inset-x-8 top-1/2 -translate-y-1/2 rounded-[20px] bg-white p-4 text-center font-semibold">Este video no se puede reproducir acá.</p>}
      {active && !failed && (
        // Mover la barra no es arrastrar la foto.
        <div onPointerDown={(e) => e.stopPropagation()} className="absolute inset-x-5 bottom-[calc(env(safe-area-inset-bottom)+84px)] flex items-center gap-3 rounded-full bg-ink/60 pr-4 pl-1.5 text-sm font-semibold text-white tabular-nums">
          <button type="button" onClick={toggle} data-press="icon" aria-label={playing ? "Pausar" : "Reproducir"} className="grid size-11 shrink-0 place-items-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4v16l13-8z" />}</svg>
          </button>
          <input type="range" min={0} max={Number.isFinite(length) && length ? length : 1} step={0.05} value={at} aria-label="Avance del video" aria-valuetext={clock(at)}
            onChange={(e) => { const t = Number(e.target.value); setAt(t); if (video.current) video.current.currentTime = t }} className="h-11 min-w-0 flex-1 touch-none accent-white" />
          <span>{clock(Number.isFinite(length) && length ? Math.max(length - at, 0) : at)}</span>
        </div>
      )}
    </div>
  )
}
