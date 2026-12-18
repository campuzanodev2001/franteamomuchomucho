"use client"

import { animate, motion, useMotionTemplate, useMotionValue, useReducedMotion, useTransform } from "framer-motion"
import { Trash2, X } from "lucide-react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { isVideo } from "@/lib/media"
import { showSlide, useSlider } from "./Carousel"
import { Clip } from "./Clip"
import { sized } from "./shapes"
import { useReturnFocus } from "./Sheet"
import { Pill } from "./ui"
import { useZoom } from "./useZoom"

/**
 * Galería a pantalla completa. La foto sale del cuadrado que se tocó y se destapa hasta
 * verse entera; al cerrar vuelve al lugar de la foto que se esté viendo. Los gestos están en `useZoom`.
 */
export function Viewer({ id, urls, source, canDelete, onDelete, onClose }: {
  id: string; urls: string[]
  /** Dónde está en la pantalla de atrás la foto `index`, o null si no se ve. */
  source: (index: number) => HTMLElement | null
  canDelete: (url: string) => boolean; onDelete: (url: string) => Promise<void>; onClose: () => void
}) {
  const { ref, index, onScroll } = useSlider(id, urls.length)
  const url = urls[index]
  const [asking, setAsking] = useState("")
  const still = useReducedMotion()
  useReturnFocus()
  const closing = useRef(false)
  const x = useMotionValue(0), y = useMotionValue(0), scale = useMotionValue(1)
  const cutX = useMotionValue(0), cutY = useMotionValue(0), round = useMotionValue(0)
  const clipPath = useMotionTemplate`inset(${cutY}px ${cutX}px round ${round}px)`
  const shown = useMotionValue(0)
  // Al arrastrar hacia abajo el fondo se aclara: se entiende que soltarla cierra.
  const dim = useTransform([shown, y], ([s, dy]: number[]) => (closing.current ? s : s * (1 - Math.min(Math.abs(dy) / 500, 0.6))))

  /** Ancho sobre alto de la foto `i`, medido en la que ya está cargada atrás. */
  function shape(i: number) {
    const img = source(i)?.querySelector("img")
    return img?.naturalWidth ? img.naturalWidth / img.naturalHeight : 1
  }

  /** Posición, escala y recorte con los que la foto entera coincide con su cuadrado de atrás. */
  function folded(i: number) {
    const el = source(i), box = ref.current?.getBoundingClientRect()
    const r = el?.getBoundingClientRect()
    if (still || !r || !box || r.bottom < 0 || r.top > innerHeight) return null
    const ratio = shape(i)
    const w = Math.min(box.width, box.height * ratio), side = Math.min(w, w / ratio)
    const size = r.width / side
    return {
      x: r.x + r.width / 2 - box.width / 2, y: r.y + r.height / 2 - box.height / 2, scale: size,
      cutX: (box.width - side) / 2, cutY: (box.height - side) / 2, round: parseFloat(getComputedStyle(el!).borderRadius) / size || 0,
    }
  }

  const move = (to: NonNullable<ReturnType<typeof folded>>) => {
    const t = { type: "spring", stiffness: 380, damping: 36 } as const
    return Promise.all([animate(x, to.x, t), animate(y, to.y, t), animate(scale, to.scale, t), animate(cutX, to.cutX, t), animate(cutY, to.cutY, t), animate(round, to.round, t)])
  }

  useLayoutEffect(() => {
    const from = folded(index)
    if (from) {
      x.set(from.x); y.set(from.y); scale.set(from.scale); cutX.set(from.cutX); cutY.set(from.cutY); round.set(from.round)
      void move({ x: 0, y: 0, scale: 1, cutX: 0, cutY: 0, round: 0 })
    }
    animate(shown, 1, { duration: 0.22 })
    // Sólo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function close() {
    if (closing.current) return
    closing.current = true
    zoom.reset()
    const to = folded(index)
    const fade = animate(shown, 0, { duration: 0.24 })
    await (to ? Promise.race([move(to), new Promise((done) => setTimeout(done, 320))]) : fade)
    onClose()
  }

  const zoom = useZoom({
    frame: ref, canZoom: !isVideo(urls[index]), ratio: () => shape(index),
    onPull: (dy) => { if (!closing.current) y.set(dy) },
    onRelease: (dy, speed, cancelled) => {
      if (closing.current) return
      if (!cancelled && (Math.abs(dy) > 110 || Math.abs(speed) > 600)) close()
      else animate(y, 0, { type: "spring", stiffness: 380, damping: 36 })
    },
  })
  const go = (to: number) => { zoom.reset(); showSlide(id, Math.max(0, Math.min(to, urls.length - 1))) }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
      if (e.target instanceof HTMLInputElement) return
      if (e.key === "ArrowRight") go(index + 1)
      if (e.key === "ArrowLeft") go(index - 1)
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  })

  return (
    <div role="dialog" aria-modal="true" aria-label={`${isVideo(url) ? "Video" : "Foto"} ${index + 1} de ${urls.length}`} className="fixed inset-0 z-50">
      <motion.div style={{ opacity: dim }} className="absolute inset-0 bg-ink" />
      <div ref={ref} onScroll={onScroll} {...zoom.gestures} style={{ touchAction: zoom.zoomed ? "none" : "pan-x" }}
        className={`no-scrollbar absolute inset-0 flex snap-x snap-mandatory overflow-y-hidden overscroll-contain select-none ${zoom.zoomed ? "overflow-x-hidden" : "overflow-x-auto"}`}>
        {urls.map((u, i) => {
          const active = i === index
          return (
            <div key={u} className="h-full w-full shrink-0 snap-center snap-always">
              {Math.abs(i - index) <= 1 && (
                <motion.div style={active ? { x, y, scale, clipPath, opacity: still ? shown : 1 } : undefined} className="h-full w-full">
                  {isVideo(u) ? <Clip url={u} active={active} dragged={zoom.dragged} /> : (
                    <motion.img src={sized(u, 1600)} alt={`Foto ${i + 1}`} referrerPolicy="no-referrer" draggable={false}
                      // Mientras llega la grande se ve la que ya estaba cargada.
                      style={{ backgroundImage: `url("${sized(u)}")`, ...(active ? { x: zoom.px, y: zoom.py, scale: zoom.z } : {}) }}
                      className="h-full w-full bg-contain bg-center bg-no-repeat object-contain" />
                  )}
                </motion.div>
              )}
            </div>
          )
        })}
      </div>
      <motion.div style={{ opacity: dim }} className="pointer-events-none absolute inset-0">
        <button onClick={close} aria-label="Cerrar foto" autoFocus data-press="icon" className="pointer-events-auto absolute top-[calc(env(safe-area-inset-top)+12px)] left-4 grid size-12 place-items-center rounded-full bg-white"><X /></button>
        {urls.length > 1 && <p aria-live="polite" className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+24px)] text-center font-semibold text-white tabular-nums">{index + 1} / {urls.length}</p>}
        {canDelete(url) && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+20px)] flex justify-center gap-3">
            {asking === url
              ? <><Pill tone="danger" onClick={() => onDelete(url).then(() => setAsking(""))}>Sí, eliminar</Pill><Pill tone="soft" onClick={() => setAsking("")}>Conservar</Pill></>
              : <Pill tone="soft" className="text-error!" onClick={() => setAsking(url)}><Trash2 size={18} /> {isVideo(url) ? "Eliminar video" : "Eliminar foto"}</Pill>}
          </div>
        )}
      </motion.div>
    </div>
  )
}
