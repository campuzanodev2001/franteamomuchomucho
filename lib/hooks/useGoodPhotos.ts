"use client"

import { useEffect, useState } from "react"

const checks = new Map<string, Promise<boolean>>()

/** Una foto sirve si carga, es grande y no es una tira: así quedan afuera logos y banners. */
function check(url: string): Promise<boolean> {
  let job = checks.get(url)
  if (!job) {
    job = new Promise((resolve) => {
      const img = new Image()
      const timer = setTimeout(() => resolve(false), 8_000)
      const end = (ok: boolean) => { clearTimeout(timer); resolve(ok) }
      img.referrerPolicy = "no-referrer"
      img.onload = () => { const ratio = img.naturalWidth / img.naturalHeight; end(img.naturalWidth >= 400 && img.naturalHeight >= 260 && ratio < 2.6 && ratio > 0.4) }
      img.onerror = () => end(false)
      img.src = url
    })
    checks.set(url, job)
  }
  return job
}

/** Devuelve las que sirven, en orden: una foto nunca le saca el lugar a otra que ya se ve. */
export function useGoodPhotos(urls: string[]): { photos: string[]; checking: boolean } {
  const [results, setResults] = useState<Record<string, boolean>>({})
  const key = urls.join("\n")
  useEffect(() => {
    let live = true
    for (const url of key ? key.split("\n") : []) check(url).then((ok) => { if (live) setResults((r) => (r[url] === ok ? r : { ...r, [url]: ok })) })
    return () => { live = false }
  }, [key])
  const pending = urls.findIndex((u) => !(u in results))
  return { photos: (pending < 0 ? urls : urls.slice(0, pending)).filter((u) => results[u]), checking: pending >= 0 }
}
