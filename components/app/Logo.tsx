"use client"

import { motion, useReducedMotion } from "framer-motion"
import { useId } from "react"
import { CIRCLE, HEART, spring } from "./shapes"

const R = 7.2
const LEFT = 8.6
const RIGHT = 15.4
const CENTER = 12

/*
 * Eclipse: dos círculos que se cruzan y, en el medio, lo que comparten.
 * Cada uno recorta al otro, así la parte común deja ver el fondo.
 * Al cargar se tapan por completo, del eclipse sale un corazón y se separan con los lados cambiados.
 */
export function Mark({ size = 32, joined = false, loop = false, colors = ["#5b2be0", "#0e0c12"] }: {
  size?: number; joined?: boolean; loop?: boolean; colors?: [string, string]
}) {
  const id = useId()
  const calm = useReducedMotion()
  const moving = loop && !calm
  const track = (from: number, to: number) => moving
    ? { initial: { cx: from }, animate: { cx: [from, CENTER, CENTER, to, to, CENTER, CENTER, from, from] } }
    : { initial: { cx: from }, animate: { cx: joined ? CENTER : from } }
  const times = [0, 0.17, 0.33, 0.45, 0.5, 0.67, 0.83, 0.95, 1]
  const cycle = { duration: 3.2, times, repeat: Infinity, ease: "easeInOut" as const }
  const transition = moving ? cycle : spring
  const tracks = [track(LEFT, RIGHT), track(RIGHT, LEFT)]
  const heart = moving
    ? { scale: [0, 0.8, 1, 0, 0, 0.8, 1, 0, 0], d: [CIRCLE, CIRCLE, HEART, CIRCLE, CIRCLE, CIRCLE, HEART, CIRCLE, CIRCLE] }
    : { scale: joined ? 1 : 0, d: joined ? HEART : CIRCLE }

  return (
    // Al dejar de cargar se dibuja de nuevo: si no, queda trabado a mitad del recorrido.
    <svg key={String(moving)} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <defs>
        {tracks.map((other, i) => (
          <mask key={i} id={`${id}${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="#fff" />
            <motion.circle {...other} cy={CENTER} r={R} fill="#000" transition={transition} />
          </mask>
        ))}
      </defs>
      {tracks.map((own, i) => (
        <g key={i} mask={`url(#${id}${1 - i})`}><motion.circle {...own} cy={CENTER} r={R} fill={colors[i]} transition={transition} /></g>
      ))}
      <motion.path fill={colors[0]} initial={{ scale: 0, d: CIRCLE }} animate={heart} transition={transition} />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <Mark size={36} />
      <span className="text-[26px] leading-none font-bold tracking-[-0.045em]">soulies</span>
    </span>
  )
}
