"use client"

import { motion } from "framer-motion"
import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import { isVideo } from "@/lib/media"
import { Photo, PlayMark, Shape, spring } from "./shapes"

/*
 * Qué foto se está viendo de cada plan. Es una sola para la tarjeta, el detalle y la
 * galería: al pasar de una vista a otra se sigue en la misma foto.
 */
const seen = new Map<string, number>()
const watchers = new Set<() => void>()
const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f) } }
export function showSlide(id: string, index: number) {
  if ((seen.get(id) ?? 0) === index) return
  seen.set(id, index)
  watchers.forEach((f) => f())
}
export const useSlide = (id: string, count: number) =>
  Math.max(0, Math.min(useSyncExternalStore(watch, () => seen.get(id) ?? 0, () => 0), count - 1))

/** Mantiene una tira con scroll en la foto que corresponde, la mueva quien la mueva. */
export function useSlider(id: string, count: number) {
  const index = useSlide(id, count)
  const ref = useRef<HTMLDivElement>(null)
  const at = (el: HTMLElement) => Math.round(el.scrollLeft / el.clientWidth)
  useLayoutEffect(() => {
    const el = ref.current
    if (el?.clientWidth && at(el) !== index) el.scrollLeft = index * el.clientWidth
  }, [index, count])
  const onScroll = () => { if (ref.current?.clientWidth) showSlide(id, Math.max(0, Math.min(at(ref.current), count - 1))) }
  return { ref, index, onScroll }
}

/**
 * Fotos que se deslizan en un cuadrado. El `layoutId` va en el marco: así crece
 * entero de la tarjeta al detalle, esté en la foto que esté.
 */
export function Carousel({ id, urls, layoutId, lived, radius = 28, lazy, onTap }: {
  id: string; urls: string[]; layoutId?: string; lived?: boolean; radius?: number; lazy?: boolean; onTap?: (index: number) => void
}) {
  const { ref, index, onScroll } = useSlider(id, urls.length)
  return (
    <motion.div layoutId={layoutId} transition={spring} style={{ borderRadius: radius }} className="relative isolate aspect-square w-full overflow-hidden bg-tint">
      <div ref={ref} onScroll={onScroll} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
        {(urls.length ? urls : [""]).map((url, i) => (
          <div key={url} data-shot={i} onClick={() => onTap?.(i)} className={`relative w-full shrink-0 snap-center snap-always ${onTap ? "cursor-pointer" : ""}`}>
            {/* Se carga la que se ve y la que sigue. */}
            {i <= index + 1 && <Photo url={url} lived={lived} radius={0} lazy={lazy} />}
            {isVideo(url) && <PlayMark />}
          </div>
        ))}
      </div>
      {urls.length > 1 && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <span className="flex gap-1 rounded-full bg-ink/45 px-2 py-1">
            {urls.map((url, i) => <Shape key={url} lived={i === index} size={12} fill={i === index ? "#ffffff" : "rgba(255,255,255,0.55)"} />)}
          </span>
        </span>
      )}
    </motion.div>
  )
}
