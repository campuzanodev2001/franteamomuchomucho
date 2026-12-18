"use client"

import { animate, useMotionValue } from "framer-motion"
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react"

const MAX = 4
const settle = { type: "spring", stiffness: 380, damping: 36 } as const
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

/**
 * Todos los gestos de la foto ampliada, en un solo lugar para que no se peleen: dos dedos
 * acercan, uno mueve la foto acercada o la arrastra para cerrar, y dos toques acercan y alejan.
 * Pasar de foto queda a cargo del desplazamiento normal.
 */
export function useZoom({ frame, ratio, canZoom, onPull, onRelease }: {
  frame: RefObject<HTMLDivElement | null>
  /** Ancho sobre alto de lo que se ve. */
  ratio: () => number
  canZoom: boolean
  onPull: (dy: number) => void
  /** Soltó el arrastre vertical. `cancelled`: lo cortó otro gesto, hay que volver. */
  onRelease: (dy: number, speed: number, cancelled: boolean) => void
}) {
  const z = useMotionValue(1), px = useMotionValue(0), py = useMotionValue(0)
  const [zoomed, setZoomed] = useState(false)
  const held = useRef(false)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const base = useRef({ x: 0, y: 0, gap: 0, z: 1, px: 0, py: 0 })
  const way = useRef<"" | "x" | "y">("")
  const trail = useRef({ y: 0, t: 0, speed: 0 })
  const moved = useRef(false)
  const tap = useRef({ t: 0, x: 0, y: 0, down: 0 })

  const lock = useCallback((on: boolean) => { held.current = on; setZoomed(on) }, [])
  const reset = useCallback(() => {
    lock(false)
    animate(z, 1, settle); animate(px, 0, settle); animate(py, 0, settle)
  }, [lock, z, px, py])

  // Safari acerca la página entera si no se lo frena acá.
  useEffect(() => {
    const el = frame.current
    const stop = (e: TouchEvent) => { if ((e.touches.length > 1 || held.current) && e.cancelable) e.preventDefault() }
    const native = (e: Event) => e.preventDefault()
    el?.addEventListener("touchmove", stop, { passive: false })
    el?.addEventListener("gesturestart", native)
    return () => { el?.removeEventListener("touchmove", stop); el?.removeEventListener("gesturestart", native) }
  }, [frame])

  /** Hasta dónde se puede mover sin que aparezca vacío al costado. */
  function edges(scale: number) {
    const { clientWidth: W, clientHeight: H } = frame.current!
    const w = Math.min(W, H * ratio()), h = w / ratio()
    return { x: Math.max(0, (w * scale - W) / 2), y: Math.max(0, (h * scale - H) / 2) }
  }
  const hold = (x: number, y: number, scale: number) => { const e = edges(scale); return { x: clamp(x, -e.x, e.x), y: clamp(y, -e.y, e.y) } }

  function read() {
    const [a, b] = [...fingers.current.values()]
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, gap: 0 }
  }
  const mark = () => { base.current = { ...read(), z: z.get(), px: px.get(), py: py.get() } }

  /** El punto que estaba entre los dedos sigue entre los dedos. */
  function around(x: number, y: number, scale: number, from = base.current) {
    const box = frame.current!.getBoundingClientRect(), cx = box.x + box.width / 2, cy = box.y + box.height / 2, grow = scale / from.z
    return { x: x - cx - (from.x - cx - from.px) * grow, y: y - cy - (from.y - cy - from.py) * grow }
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse" && e.button) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.current.size === 1) {
      way.current = ""
      moved.current = false
      trail.current = { y: e.clientY, t: e.timeStamp, speed: 0 }
      tap.current.down = e.timeStamp
    } else {
      if (way.current === "y") onRelease(0, 0, true)
      way.current = "x"
      moved.current = true
      if (canZoom) lock(true)
    }
    mark()
  }

  function onPointerMove(e: PointerEvent) {
    if (!fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const now = read(), from = base.current, dx = now.x - from.x, dy = now.y - from.y
    if (now.gap) {
      if (!canZoom) return
      const scale = clamp(from.z * (now.gap / from.gap), 0.8, MAX * 1.2), to = around(now.x, now.y, scale)
      z.set(scale); px.set(to.x); py.set(to.y)
      return
    }
    if (Math.hypot(dx, dy) > 8) moved.current = true
    if (held.current) {
      const to = hold(from.px + dx, from.py + dy, z.get())
      px.set(to.x); py.set(to.y)
      return
    }
    if (!way.current && moved.current) way.current = Math.abs(dy) > Math.abs(dx) ? "y" : "x"
    if (way.current !== "y") return
    const t = trail.current, dt = e.timeStamp - t.t
    if (dt > 0) trail.current = { y: e.clientY, t: e.timeStamp, speed: ((e.clientY - t.y) / dt) * 1000 }
    onPull(dy)
  }

  function lift(e: PointerEvent, cancelled: boolean) {
    if (!fingers.current.delete(e.pointerId)) return
    // Levantó uno de los dos: sigue con el que queda, sin saltos.
    if (fingers.current.size) return mark()
    if (held.current) {
      if (z.get() < 1.08) return reset()
      const scale = Math.min(z.get(), MAX), to = hold(px.get(), py.get(), scale)
      animate(z, scale, settle); animate(px, to.x, settle); animate(py, to.y, settle)
    } else if (way.current === "y") {
      // Si frenó antes de soltar, no cuenta como impulso.
      onRelease(e.clientY - base.current.y, e.timeStamp - trail.current.t > 80 ? 0 : trail.current.speed, cancelled)
    }
    if (cancelled || moved.current || !canZoom || e.timeStamp - tap.current.down > 300) return
    const again = e.timeStamp - tap.current.t < 320 && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) < 40
    tap.current = { ...tap.current, t: again ? 0 : e.timeStamp, x: e.clientX, y: e.clientY }
    if (!again) return
    if (held.current) return reset()
    lock(true)
    const to = around(e.clientX, e.clientY, 2.5, { ...base.current, x: e.clientX, y: e.clientY, z: 1, px: 0, py: 0 }), end = hold(to.x, to.y, 2.5)
    animate(z, 2.5, settle); animate(px, end.x, settle); animate(py, end.y, settle)
  }

  return {
    z, px, py, zoomed, reset, dragged: () => moved.current,
    gestures: { onPointerDown, onPointerMove, onPointerUp: (e: PointerEvent) => lift(e, false), onPointerCancel: (e: PointerEvent) => lift(e, true) },
  }
}
