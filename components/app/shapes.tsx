"use client"

import { motion, type Transition } from "framer-motion"
import { useState } from "react"
import { formatScore } from "@/lib/utils"

/** Resorte común a todas las transformaciones. */
export const spring: Transition = { type: "spring", stiffness: 380, damping: 32 }

/*
 * Las dos formas tienen los mismos cuatro tramos, así una se transforma en la otra.
 * Círculo = pendiente. Corazón = vivido.
 */
export const CIRCLE = "M12 3 C16.97 3 21 7.03 21 12 C21 16.97 16.97 21 12 21 C7.03 21 3 16.97 3 12 C3 7.03 7.03 3 12 3 Z"
export const HEART = "M12 6.2 C14.2 2.2 21.6 2.6 21.6 9 C21.6 14.2 15.6 18 12 21.2 C8.4 18 2.4 14.2 2.4 9 C2.4 2.6 9.8 2.2 12 6.2 Z"

export function Shape({ lived, size = 24, fill = "var(--color-brand)", stroke = "none" }: {
  lived: boolean; size?: number; fill?: string; stroke?: string
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <motion.path initial={false} animate={{ d: lived ? HEART : CIRCLE, fill, stroke }} strokeWidth={1.5} transition={spring} />
    </svg>
  )
}

export function Score({ value, size = 56 }: { value: number; size?: number }) {
  return (
    <span className="relative inline-grid place-items-center" role="img" aria-label={`${formatScore(value)} de 5`}>
      <Shape lived size={size} />
      <span aria-hidden="true" className="absolute font-bold text-white" style={{ fontSize: size * 0.29, marginTop: -size * 0.04 }}>
        {formatScore(value)}
      </span>
    </span>
  )
}

/** Cinco círculos que se vuelven corazones hasta la nota elegida. */
export function Hearts({ value, onChange, dark }: { value: number; onChange: (n: number) => void; dark?: boolean }) {
  const on = dark ? "#ffffff" : "#5b2be0"
  const off = dark ? "rgba(255,255,255,0.28)" : "rgba(91,43,224,0.18)"
  return (
    <div className="flex justify-between" role="radiogroup" aria-label="Puntuación">
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} de 5`}
          whileTap={{ scale: 1.25 }} onClick={() => onChange(n)} className="grid size-13 place-items-center">
          <Shape lived={n <= value} size={44} fill={n <= value ? on : off} />
        </motion.button>
      ))}
    </div>
  )
}

/** De una foto de perfil subida, Cloudinary recorta la cara. */
const face = (url: string) => url.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, "$1f_auto,q_auto,c_fill,g_face,w_288,h_288/")

export function Avatar({ src, name, size }: { src?: string; name: string; size: number }) {
  const [failed, setFailed] = useState(false)
  return src && !failed ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={face(src)} alt={name} width={size} height={size} referrerPolicy="no-referrer" onError={() => setFailed(true)}
      className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid place-items-center rounded-full bg-ink font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {name[0]?.toUpperCase()}
    </span>
  )
}

/** Cloudinary entrega la foto al tamaño justo. */
const sized = (url: string) => url.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?!.*f_auto)/, "$1f_auto,q_auto,w_900/")

/**
 * Foto cuadrada en toda la app: al compartir `layoutId` y proporción, la de la
 * tarjeta crece hasta ser la del detalle sin deformarse.
 */
export function Photo({ url, layoutId, lived = false, radius = 28, className = "" }: {
  url?: string | null; layoutId?: string; lived?: boolean; radius?: number; className?: string
}) {
  const [stage, setStage] = useState(0)
  const src = url ? [...new Set([sized(url), url])][stage] : undefined
  return src ? (
    <motion.img layoutId={layoutId} src={src} alt="" referrerPolicy="no-referrer" transition={spring}
      onError={() => setStage((s) => s + 1)} style={{ borderRadius: radius }} className={`aspect-square w-full bg-tint object-cover ${className}`} />
  ) : (
    <motion.div layoutId={layoutId} transition={spring} style={{ borderRadius: radius }}
      className={`grid aspect-square w-full place-items-center bg-tint [&_svg]:h-2/5 [&_svg]:w-2/5 ${className}`}>
      <Shape lived={lived} />
    </motion.div>
  )
}
