"use client"

import { AnimatePresence, motion, MotionConfig } from "framer-motion"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useAuth } from "@/lib/hooks/useAuth"
import { useCoupleData } from "@/lib/hooks/useCoupleData"
import { still } from "@/lib/media"
import { notifyPartner, type NotificationEvent } from "@/lib/notifications"
import type { ListName } from "@/lib/types"
import { CoverForm } from "./CoverForm"
import { Home } from "./Home"
import { ItemDetail } from "./ItemDetail"
import { ItemForm } from "./ItemForm"
import { Shopping, Wishlist } from "./Lists"
import { Loading } from "./Loading"
import { MeetingForm } from "./MeetingForm"
import { Nav } from "./Nav"
import { PlanDetail } from "./PlanDetail"
import { PlanForm } from "./PlanForm"
import { Plans, type View } from "./Plans"
import { Settings } from "./Settings"
import { Origin } from "./Sheet"
import { Souly } from "./Souly"
import { SoulyOrb } from "./SoulyOrb"
import { useSouly } from "./useSouly"

type Composer = { from?: string } & (
  | { kind: "plan"; id?: string; day?: string }
  | { kind: "cover"; id: string }
  | { kind: "item"; list: ListName; id?: string }
  | { kind: "meeting" }
  | { kind: "souly" })

const VIEWS: View[] = ["inicio", "planes", "wishlist", "compras"]

export function App() {
  const { user, firebaseUser, loading: authLoading, error: authError, signOut, updateUser } = useAuth()
  const coupleId = user?.coupleId ?? null
  const uid = firebaseUser?.uid ?? null
  const data = useCoupleData(coupleId, uid)
  const router = useRouter()
  const params = useSearchParams()
  const [composer, setComposer] = useState<Composer | null>(null)
  const [settings, setSettings] = useState<{ x: number; y: number } | null>(null)
  const [origin, setOrigin] = useState("plan")
  const pushed = useRef(false)
  const notify = (event: NotificationEvent, p?: { id?: string; name: string }) => {
    if (coupleId && uid && user) void notifyPartner({ coupleId, senderUid: uid, senderName: user.displayName, event, activityName: p?.name, activityId: p?.id })
  }
  const talk = useSouly({ coupleId, me: data.me, partner: data.partner, about: data.config?.about[uid ?? ""], names: data.activities.map((a) => a.name), notify })

  // La pantalla vive en la URL: volver con el gesto del iPhone cierra el detalle.
  const view = VIEWS.find((v) => v === params.get("v")) ?? "inicio"
  const plan = data.activities.find((a) => a.id === params.get("plan"))
  const list: ListName = params.get("list") === "shopping" ? "shopping" : "wishlist"
  const item = data.config?.[list].find((i) => i.id === params.get("item"))
  const itemOrigin = view === "inicio" ? "home" : "list"

  useEffect(() => {
    if (!authLoading && !authError && !user) router.replace("/")
    else if (!authLoading && user && !user.coupleId) router.replace("/onboarding")
  }, [authLoading, authError, user, router])

  const covered = !!(plan || item || composer || settings)
  useEffect(() => {
    document.documentElement.style.overflow = covered ? "hidden" : ""
    return () => { document.documentElement.style.overflow = "" }
  }, [covered])

  function go(v: View) {
    window.history.pushState(null, "", v === "inicio" ? "/dashboard" : `/dashboard?v=${v}`)
    window.scrollTo(0, 0)
  }
  function openDetail(query: string) {
    pushed.current = true
    window.history.pushState(null, "", `/dashboard?v=${view}&${query}`)
  }
  function closeDetail() {
    if (pushed.current) window.history.back()
    else window.history.replaceState(null, "", `/dashboard?v=${view}`)
    pushed.current = false
  }

  if (authLoading || !user || !firebaseUser || !coupleId || data.loading || !data.me)
    return <Loading error={!!(authError || data.error)} />

  const me = data.me
  const openPlan = (id: string, from: string) => { setOrigin(from); openDetail(`plan=${id}`) }
  const openItem = (l: ListName, id: string) => openDetail(`list=${l}&item=${id}`)
  const addItem = (l: ListName, from?: string) => setComposer({ kind: "item", list: l, from })
  const close = () => setComposer(null)
  const souly = (from = "souly") => setComposer({ kind: "souly", from })
  const composed = composer && "id" in composer ? data.activities.find((a) => a.id === composer.id) : undefined
  const own = (data.galleries[composed?.id ?? ""] ?? []).map((g) => still(g.url))

  return (
    <Origin value={composer ? composer.from ?? "nav" : null}>
    <MotionConfig reducedMotion="user">
      <main className="mx-auto max-w-lg px-5 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+112px)]" inert={covered}>
        <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
        {view === "inicio" && <Home data={data} coupleId={coupleId} go={go} open={openPlan} openItem={openItem}
          addPlan={(day) => setComposer({ kind: "plan", day })} addItem={addItem} onSettings={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setSettings({ x: r.x + r.width / 2, y: r.y + r.height / 2 })
          }} onMeeting={() => setComposer({ kind: "meeting" })} onSouly={souly} />}
        {view === "planes" && <Plans data={data} open={openPlan} add={() => setComposer({ kind: "plan" })} onSouly={souly} />}
        {view === "wishlist" && <Wishlist data={data} open={(id) => openItem("wishlist", id)} add={(from) => addItem("wishlist", from)} onSouly={souly} />}
        {view === "compras" && <Shopping data={data} coupleId={coupleId} open={(id) => openItem("shopping", id)} add={(from) => addItem("shopping", from)} onSouly={souly} />}
        </motion.div>
      </main>

      <Nav view={view} go={go} inert={covered}
        onAdd={() => (view === "wishlist" ? addItem("wishlist") : view === "compras" ? addItem("shopping") : setComposer({ kind: "plan" }))} />
      <SoulyOrb inert={covered} waiting={talk.waiting} thinking={talk.phase !== "idle"} onOpen={() => souly()} />

      <AnimatePresence>
        {plan && <PlanDetail key={plan.id} plan={plan} origin={origin} inert={!!composer} data={data} coupleId={coupleId} me={me} notify={notify}
          onClose={closeDetail} onEdit={() => setComposer({ kind: "plan", id: plan.id })} onCover={(from) => setComposer({ kind: "cover", id: plan.id, from })} />}
        {item && <ItemDetail key={item.id} item={item} list={list} origin={itemOrigin} inert={!!composer} coupleId={coupleId} me={me}
          onClose={closeDetail} onEdit={() => setComposer({ kind: "item", list, id: item.id })} />}
      </AnimatePresence>

      <AnimatePresence>
      {composer?.kind === "plan" && <PlanForm key="plan" plan={composed} photos={own} day={composer.day} coupleId={coupleId} me={me} about={data.config?.about[me.uid]} onClose={close} onCreated={(id) => openPlan(id, "new")} notify={notify} />}
      {composer?.kind === "cover" && composed && <CoverForm key="cover" plan={composed} photos={own} coupleId={coupleId} onClose={close} />}
      {composer?.kind === "item" && <ItemForm key="item" list={composer.list} item={data.config?.[composer.list].find((i) => i.id === composer.id)} coupleId={coupleId} uid={me.uid} about={data.config?.about[me.uid]} onClose={close} />}
      {composer?.kind === "meeting" && <MeetingForm key="meeting" current={data.config?.countdown?.targetDate.toDate() ?? null} coupleId={coupleId} uid={me.uid} onClose={close} notify={notify} />}
      {composer?.kind === "souly" && <Souly key="souly" talk={talk} data={data} view={view} onClose={close} go={(v) => { close(); go(v) }} />}
      </AnimatePresence>

      <AnimatePresence>
        {settings && <Settings origin={settings} data={data} coupleId={coupleId} user={user} onUpdateUser={updateUser} onClose={() => setSettings(null)}
          onMeeting={() => { setSettings(null); setComposer({ kind: "meeting" }) }}
          onSignOut={async () => { await signOut(); router.replace("/") }} />}
      </AnimatePresence>
    </MotionConfig>
    </Origin>
  )
}
