"use client"

import { motion, type Transition } from "framer-motion"
import { useState } from "react"
import { isVideo, still } from "@/lib/media"
import { formatScore } from "@/lib/utils"

/** Resorte común a todas las transformaciones. */
export const spring: Transition = { type: "spring", stiffness: 380, damping: 32 }
/** Para lo chico que sigue al dedo: la marca de la barra y las pestañas. */
export const quick: Transition = { type: "spring", stiffness: 700, damping: 48 }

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

/** Nota ya puesta, con las mismas formas con las que se elige. */
export function Rating({ value, size = 20 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${formatScore(value)} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => <Shape key={n} lived={n <= value} size={size} fill={n <= value ? "#5b2be0" : "rgba(91,43,224,0.2)"} />)}
    </span>
  )
}

/** Cinco círculos que se vuelven corazones hasta la nota elegida. */
export function Hearts({ value, onChange, dark }: { value: number; onChange: (n: number) => void; dark?: boolean }) {
  const on = dark ? "#ffffff" : "#5b2be0"
  const off = dark ? "rgba(255,255,255,0.55)" : "rgba(91,43,224,0.12)"
  return (
    <div className="flex justify-between" role="radiogroup" aria-label="Puntuación">
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} de 5`} data-press="none"
          whileTap={{ scale: 1.25 }} onClick={() => onChange(n)} className="grid size-13 place-items-center">
          <Shape lived={n <= value} size={44} fill={n <= value ? on : off} stroke={dark ? "none" : on} />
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

/** Cloudinary entrega la foto al tamaño justo; de un video, su primer cuadro. */
export const sized = (url: string, width = 900) => isVideo(url) ? still(url, width) : url.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?!.*f_auto)/, `$1f_auto,q_auto,w_${width}/`)

/**
 * Foto cuadrada en toda la app: al compartir `layoutId` y proporción, la de la
 * tarjeta crece hasta ser la del detalle sin deformarse.
 */
export function Photo({ url, layoutId, lived = false, radius = 28, lazy, className = "" }: {
  url?: string | null; layoutId?: string; lived?: boolean; radius?: number; lazy?: boolean; className?: string
}) {
  const [stage, setStage] = useState(0)
  const src = url ? [...new Set([sized(url), still(url)])][stage] : undefined
  return src ? (
    <motion.img layoutId={layoutId} src={src} alt="" referrerPolicy="no-referrer" loading={lazy ? "lazy" : undefined} transition={spring}
      onError={() => setStage((s) => s + 1)} style={{ borderRadius: radius }} className={`aspect-square w-full bg-tint object-cover ${className}`} />
  ) : (
    <motion.div layoutId={layoutId} transition={spring} style={{ borderRadius: radius }}
      className={`grid aspect-square w-full place-items-center bg-tint [&_svg]:h-2/5 [&_svg]:w-2/5 ${className}`}>
      <Shape lived={lived} />
    </motion.div>
  )
}

/** Señal de que ese cuadrado es un video. */
export function PlayMark({ size = 56 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
      <span className="grid place-items-center rounded-full bg-white text-brand" style={{ width: size, height: size }}>
        <svg width={size * 0.42} height={size * 0.42} viewBox="0 0 24 24" fill="currentColor"><path d="M8 4.6v14.8a1.2 1.2 0 0 0 1.8 1l11.6-7.4a1.2 1.2 0 0 0 0-2L9.8 3.6A1.2 1.2 0 0 0 8 4.6Z" /></svg>
      </span>
    </span>
  )
}

/** Hasta cuatro fotos en el mismo cuadrado, para lo que tiene varios links. */
export function Collage({ urls, layoutId, radius = 28 }: { urls: string[]; layoutId?: string; radius?: number }) {
  if (urls.length < 2) return <Photo key={urls[0]} url={urls[0]} layoutId={layoutId} radius={radius} />
  // Con dos o tres hay mitades: ahí el producto entra entero en vez de recortarse.
  const half = (i: number) => urls.length === 2 || (urls.length === 3 && i === 0)
  return (
    <motion.div layoutId={layoutId} transition={spring} style={{ borderRadius: radius }} className="isolate grid aspect-square w-full grid-cols-2 grid-rows-2 gap-[2px] overflow-hidden bg-line">
      {urls.slice(0, 4).map((url, i) => (
        <span key={url} className={`min-h-0 min-w-0 bg-white ${half(i) ? "row-span-2" : ""}`}>
          <Photo url={url} radius={0} className={`aspect-auto! h-full bg-white! ${half(i) ? "object-contain!" : ""}`} />
        </span>
      ))}
    </motion.div>
  )
}
