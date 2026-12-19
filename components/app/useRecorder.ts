"use client"

import { motionValue, type MotionValue } from "framer-motion"
import { useCallback, useEffect, useRef, useState } from "react"

/** Más largo no entra cómodo en un solo pedido. */
export const MAX_SECONDS = 120
/** Por debajo de esto no hubo voz: no vale la pena mandarlo. */
const QUIET = 0.02

export type MicProblem = "denied" | "missing" | "silent"

/**
 * Graba la voz y la entrega entera. No usa el reconocimiento de Safari: en iOS 27 deja de oír
 * después de la primera vez (webkit.org/b/321436).
 */
export function useRecorder({ onDone, onProblem }: { onDone: (audio: Blob) => void; onProblem: (p: MicProblem) => void }) {
  const [state, setState] = useState<"off" | "asking" | "on">("off")
  const [seconds, setSeconds] = useState(0)
  /** Volumen de 0 a 1, para el dibujo. Va aparte de React: cambia en cada cuadro. */
  const [level] = useState<MotionValue<number>>(() => motionValue(0))
  const take = useRef<{ stop: (keep: boolean) => void } | null>(null)
  const turn = useRef(0)
  const events = useRef({ onDone, onProblem })
  useEffect(() => { events.current = { onDone, onProblem } })

  const end = useCallback((keep: boolean) => {
    turn.current++
    take.current?.stop(keep)
    take.current = null
    setState("off")
    level.set(0)
  }, [level])
  useEffect(() => () => end(false), [end])

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return events.current.onProblem("missing")
    const mine = ++turn.current
    setState("asking")
    setSeconds(0)
    // Tiene que nacer en el toque: si no, el iPhone lo deja en pausa.
    const sound = new AudioContext()
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch (e) {
      void sound.close()
      if (mine !== turn.current) return
      setState("off")
      return events.current.onProblem((e as DOMException).name === "NotFoundError" ? "missing" : "denied")
    }
    const release = () => { stream.getTracks().forEach((t) => t.stop()); void sound.close() }
    // Cancelaron mientras el iPhone pedía permiso.
    if (mine !== turn.current) return release()

    const type = ["audio/mp4", "audio/webm;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t))
    const recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 })
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }

    void sound.resume()
    const ear = sound.createAnalyser()
    ear.fftSize = 512
    sound.createMediaStreamSource(stream).connect(ear)
    const wave = new Uint8Array(ear.fftSize)
    const began = performance.now()
    let peak = 0, frame = 0, heard = false
    const listen = () => {
      ear.getByteTimeDomainData(wave)
      let sum = 0
      for (const v of wave) sum += ((v - 128) / 128) ** 2
      const volume = Math.sqrt(sum / wave.length)
      heard ||= sound.state === "running"
      peak = Math.max(peak, volume)
      // Sube rápido y baja lento, para que no tiemble.
      const now = level.get(), target = Math.min(1, volume * 5)
      level.set(now + (target - now) * (target > now ? 0.5 : 0.12))
      const elapsed = Math.floor((performance.now() - began) / 1000)
      setSeconds(elapsed)
      if (elapsed >= MAX_SECONDS) return end(true)
      frame = requestAnimationFrame(listen)
    }

    const stop = (keep: boolean) => {
      cancelAnimationFrame(frame)
      recorder.onstop = () => {
        release()
        if (!keep) return
        if (!chunks.length || (heard && peak < QUIET)) return events.current.onProblem("silent")
        events.current.onDone(new Blob(chunks, { type: recorder.mimeType || type || "audio/mp4" }))
      }
      if (recorder.state === "inactive") recorder.onstop(new Event("stop"))
      else recorder.stop()
    }
    take.current = { stop }
    // Una llamada o cambiar de app corta el micrófono: se usa lo que se llegó a decir.
    stream.getAudioTracks()[0].onended = () => { if (mine === turn.current) end(true) }
    recorder.start(1000)
    setState("on")
    frame = requestAnimationFrame(listen)
  }

  return { state, seconds, level, start, finish: () => end(true), cancel: () => end(false) }
}
