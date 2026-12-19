"use client"

import { motion, useMotionValue, useReducedMotion, useTransform, animate, type MotionValue } from "framer-motion"
import { useContext, useEffect, useId, useRef, useState } from "react"
import { Mark } from "./Logo"
import { spring } from "./shapes"
import { Origin } from "./Sheet"

const SIZE = 60
const WHITE: [string, string] = ["#ffffff", "#ffffff"]

/** Las dos almas del logo. Con la voz se separan; en silencio se juntan. */
export function Voice({ level, size }: { level: MotionValue<number>; size: number }) {
  const id = useId()
  const calm = useReducedMotion()
  const gap = useTransform(level, (v) => 1.6 + (calm ? 1.8 : v * 4))
  const left = useTransform(gap, (g) => 12 - g), right = useTransform(gap, (g) => 12 + g)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="overflow-visible">
      <defs>
        {[right, left].map((other, i) => (
          <mask key={i} id={`${id}${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="#fff" /><motion.circle cx={other} cy={12} r={6} fill="#000" />
          </mask>
        ))}
      </defs>
      {[left, right].map((own, i) => <g key={i} mask={`url(#${id}${i})`}><motion.circle cx={own} cy={12} r={6} fill="#fff" /></g>)}
    </svg>
  )
}

/** La esfera. Se arrastra y se queda en el costado más cercano; se acuerda de dónde la dejaron. */
export function SoulyOrb({ onOpen, waiting, thinking, inert }: { onOpen: () => void; waiting: number; thinking: boolean; inert: boolean }) {
  const open = useContext(Origin) === "souly"
  const area = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0), y = useMotionValue(0)
  const [placed, setPlaced] = useState(false)
  const dragged = useRef(false)
  const spot = useRef({ right: true, at: 1 })

  useEffect(() => {
    try { spot.current = { ...spot.current, ...JSON.parse(localStorage.getItem("souly-spot") ?? "{}") } } catch { /* Se queda abajo a la derecha. */ }
    const place = () => {
      const box = area.current!.getBoundingClientRect()
      x.set(spot.current.right ? box.width - SIZE : 0)
      y.set((box.height - SIZE) * spot.current.at)
      setPlaced(true)
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [x, y])

  function drop() {
    const box = area.current!.getBoundingClientRect()
    const right = x.get() + SIZE / 2 > box.width / 2
    spot.current = { right, at: Math.min(1, Math.max(0, y.get() / (box.height - SIZE))) }
    void animate(x, right ? box.width - SIZE : 0, spring)
    try { localStorage.setItem("souly-spot", JSON.stringify(spot.current)) } catch { /* Sólo no se acuerda. */ }
  }

  return (
    <div ref={area} inert={inert} className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+12px)] bottom-[calc(env(safe-area-inset-bottom)+84px)] z-20 mx-auto max-w-lg">
      <motion.button type="button" drag dragConstraints={area} dragElastic={0.08} dragMomentum={false} style={{ x, y, width: SIZE, height: SIZE, opacity: placed ? 1 : 0 }}
        onPointerDown={() => { dragged.current = false }} onDragStart={() => { dragged.current = true }} onDragEnd={drop} onClick={() => { if (!dragged.current) onOpen() }}
        aria-label={waiting ? `Hablar con Souly, ${waiting} sin guardar` : "Hablar con Souly"} data-press="icon" className="pointer-events-auto absolute top-0 left-0 grid touch-none place-items-center">
        {!open && <motion.span layoutId="composer-souly" transition={spring} style={{ borderRadius: SIZE / 2, backgroundColor: "#5b2be0" }} className="absolute inset-0" />}
        <span className="relative"><Mark size={36} loop={thinking} colors={WHITE} /></span>
        {waiting > 0 && !open && <span className="absolute -top-1 -right-1 grid h-6 min-w-6 place-items-center rounded-full border-2 border-white bg-ink px-1 text-[12px] leading-none font-bold text-white tabular-nums">{waiting}</span>}
      </motion.button>
    </div>
  )
}

/** El mismo asistente, con nombre, dentro de cada sección. */
export function AskSouly({ id, onClick, className = "" }: { id: string; onClick: (from: string) => void; className?: string }) {
  const from = `souly-${id}`
  const open = useContext(Origin) === from
  return (
    <button type="button" data-press="card" onClick={() => onClick(from)} className={`relative flex min-h-14 w-full items-center justify-center font-semibold text-brand ${className}`}>
      {!open && <motion.span layoutId={`composer-${from}`} transition={spring} style={{ borderRadius: 28, backgroundColor: "#ece6fd" }} className="absolute inset-0" />}
      <span className="relative flex items-center gap-2"><Mark size={24} /> Hablar con Souly</span>
    </button>
  )
}
