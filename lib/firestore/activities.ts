import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  query,
  orderBy,
} from "firebase/firestore"
import { db } from "@/lib/firebase"
import { keyHasPassed, keyToLocalDate, keyToTimestamp } from "@/lib/dates"
import type { Activity, ActivityLocation, ActivityStatus, ImportanceLevel } from "@/lib/types"

function activitiesCol(coupleId: string) {
  return collection(db, "couples", coupleId, "activities")
}

function activityDoc(coupleId: string, activityId: string) {
  return doc(db, "couples", coupleId, "activities", activityId)
}

export function subscribeActivities(
  coupleId: string,
  onData: (activities: Activity[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(activitiesCol(coupleId), orderBy("createdAt", "desc"))
  return onSnapshot(
    q,
    (snap) => {
      const activities = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Activity))
      onData(activities)
    },
    onError
  )
}

export interface PlanInput {
  name: string
  importance: ImportanceLevel
  day: string | null
  time: string
  location: ActivityLocation | null
  link: string | null
  done: boolean
  /** Sólo recuerdan el mes. */
  approx?: boolean
}

/** El estado sale de la fecha: sin fecha es idea (o algo hecho que no recuerdan cuándo), futura es próximo, pasada ya está hecha. */
function statusFor({ day, time, done }: PlanInput): ActivityStatus {
  if (!day) return done ? "done" : "todo"
  return done || keyHasPassed(day, time) ? "done" : "confirmed"
}

export async function createPlan(coupleId: string, uid: string, input: PlanInput, id?: string): Promise<string> {
  const status = statusFor(input)
  // Con `id`, repetir el guardado pisa el mismo plan en vez de duplicarlo.
  const ref = id ? activityDoc(coupleId, id) : doc(activitiesCol(coupleId))
  await setDoc(ref, {
    name: input.name,
    importance: input.importance,
    photoUrl: "",
    createdBy: uid,
    createdAt: serverTimestamp(),
    status,
    ...(input.day ? { date: keyToTimestamp(input.day), time: input.time } : {}),
    ...(input.day && input.approx ? { approx: "month" } : {}),
    ...(input.location ? { location: input.location } : {}),
    ...(input.link ? { link: input.link } : {}),
    ...(status === "done" && input.day ? { completedAt: Timestamp.fromDate(keyToLocalDate(input.day, input.time || "12:00")) } : {}),
  })
  return ref.id
}

export async function updatePlan(coupleId: string, plan: Activity, input: PlanInput): Promise<void> {
  const status = plan.status === "done" ? "done" : statusFor(input)
  await updateDoc(activityDoc(coupleId, plan.id), {
    name: input.name,
    importance: input.importance,
    status,
    // Si sólo recordaban el mes y no pusieron un día, queda como estaba.
    ...(plan.approx && !input.day ? {} : {
      date: input.day ? keyToTimestamp(input.day) : deleteField(),
      time: input.day ? input.time : deleteField(),
      approx: deleteField(),
    }),
    location: input.location ?? deleteField(),
    link: input.link ?? deleteField(),
    ...(status === "done" && plan.status !== "done" ? { completedAt: serverTimestamp() } : {}),
  })
}

export async function setPlanPhoto(coupleId: string, id: string, photoUrl: string): Promise<void> {
  await updateDoc(activityDoc(coupleId, id), { photoUrl })
}

/** Una idea sin fecha también se puede marcar como hecha: se guarda con el día que digan. */
export async function completePlan(coupleId: string, plan: Activity, day: string): Promise<void> {
  await updateDoc(activityDoc(coupleId, plan.id), {
    status: "done",
    completedAt: serverTimestamp(),
    ...(plan.date ? {} : { date: keyToTimestamp(day), time: "" }),
  })
}

export async function deleteActivity(coupleId: string, activityId: string): Promise<void> {
  await deleteDoc(activityDoc(coupleId, activityId))
}
