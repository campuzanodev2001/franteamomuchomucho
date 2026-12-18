"use client"

import { useEffect, useMemo, useState } from "react"
import { subscribeActivities } from "@/lib/firestore/activities"
import { subscribeCouple } from "@/lib/firestore/couples"
import { subscribeGallery } from "@/lib/firestore/gallery"
import { subscribeConfig, type CoupleConfig } from "@/lib/firestore/lists"
import { subscribeReviews } from "@/lib/firestore/reviews"
import type { Activity, Couple, GalleryPhoto, Review } from "@/lib/types"

export interface Person { uid: string; name: string; photo: string }

export function useCoupleData(coupleId: string | null, uid: string | null) {
  const [activities, setActivities] = useState<Activity[] | null>(null)
  const [couple, setCouple] = useState<Couple | null>(null)
  const [config, setConfig] = useState<CoupleConfig | null>(null)
  const [reviews, setReviews] = useState<Record<string, Review[]>>({})
  const [galleries, setGalleries] = useState<Record<string, GalleryPhoto[]>>({})
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!coupleId) return
    const stops = [
      subscribeActivities(coupleId, setActivities, setError),
      subscribeCouple(coupleId, setCouple, setError),
      subscribeConfig(coupleId, setConfig, setError),
    ]
    return () => stops.forEach((stop) => stop())
  }, [coupleId])

  const doneIds = (activities ?? []).filter((a) => a.status === "done").map((a) => a.id).sort().join(",")
  useEffect(() => {
    if (!coupleId || !doneIds) return
    const stops = doneIds.split(",").flatMap((id) => [
      subscribeReviews(coupleId, id, (r) => setReviews((all) => ({ ...all, [id]: r }))),
      subscribeGallery(coupleId, id, (g) => setGalleries((all) => ({ ...all, [id]: g }))),
    ])
    return () => stops.forEach((stop) => stop())
  }, [coupleId, doneIds])

  const { me, partner } = useMemo(() => {
    const person = (id?: string): Person | null => id && couple
      ? { uid: id, name: (couple.memberNames?.[id] ?? "").split(" ")[0] || "Pareja", photo: couple.memberPhotos?.[id] ?? "" }
      : null
    return { me: person(uid ?? undefined), partner: person(couple?.members.find((m) => m !== uid)) }
  }, [couple, uid])

  return { activities: activities ?? [], config, reviews, galleries, me, partner, error, loading: !activities || !couple || !config }
}

export type CoupleData = ReturnType<typeof useCoupleData>

/** Fotos del plan en orden: la portada y después las que subieron. */
export function planPhotos(plan: Activity, gallery: GalleryPhoto[] = []): string[] {
  return [...new Set([plan.photoUrl, ...gallery.map((g) => g.url)].filter(Boolean))]
}

/** Nota de la pareja: promedio de las reseñas que haya. */
export function score(reviews: Review[] | undefined): number | null {
  if (!reviews?.length) return null
  return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
}
