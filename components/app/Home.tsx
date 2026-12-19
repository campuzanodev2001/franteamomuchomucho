"use client"

import { Settings } from "lucide-react"
import { dayKey, daysSince, formatKey, localKey, planHasPassed, planMoment } from "@/lib/dates"
import { itemImages, itemPrice } from "@/lib/firestore/lists"
import type { CoupleData } from "@/lib/hooks/useCoupleData"
import type { Activity, ListName } from "@/lib/types"
import { formatPrice } from "@/lib/utils"
import { Calendar } from "./Calendar"
import { Countdown } from "./Countdown"
import { CoupleHeader } from "./CoupleHeader"
import { ShoppingRow } from "./Lists"
import { Logo } from "./Logo"
import { Collage, Photo } from "./shapes"
import { AskSouly } from "./SoulyOrb"
import { Cta, Empty, Pill, Section } from "./ui"
import { sortPlans, type View } from "./Plans"

const strip = "no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5"

export function Home({ data, coupleId, go, open, openItem, addPlan, addItem, onSettings, onMeeting, onSouly }: {
  data: CoupleData; coupleId: string; go: (v: View) => void; open: (id: string, origin: string) => void
  openItem: (list: ListName, id: string) => void; addPlan: (day?: string) => void; addItem: (list: ListName, from: string) => void
  onSettings: (e: React.MouseEvent) => void; onMeeting: () => void; onSouly: (from: string) => void
}) {
  const { activities, config, me, partner } = data
  const confirmed = sortPlans(activities, "confirmed")
  const overdue = confirmed.filter(planHasPassed)
  const [next, ...later] = confirmed.filter((p) => !planHasPassed(p))
  const ideas = sortPlans(activities, "todo")
  const meeting = config?.countdown?.targetDate.toDate() ?? null
  const meetingKey = meeting ? localKey(meeting) : null
  const meetingAhead = !!meeting && meeting > new Date()
  const meetingDays = meetingKey ? -daysSince(meetingKey) : 0
  const pending = (config?.shopping ?? []).filter((i) => !i.boughtBy)
  const total = pending.reduce((sum, i) => sum + (itemPrice(i) ?? 0), 0)
  const wishes = config?.wishlist ?? []

  return (
    <>
      <header className="pt-3">
        <div className="flex items-center justify-between">
          <Logo />
          <button onClick={onSettings} aria-label="Ajustes" data-press="icon" className="-mr-2 grid size-12 place-items-center"><Settings size={24} /></button>
        </div>
        <h1 className="mt-5 text-[32px] leading-tight font-bold tracking-tight">Bienvenido, {me?.name}</h1>
      </header>
      {me && <CoupleHeader me={me} partner={partner} since={config?.since ?? null} coupleId={coupleId} />}
      <AskSouly id="inicio" onClick={onSouly} className="mt-6" />

      <Section title="Próximos planes" action={next ? { label: "Ver todos", onClick: () => go("planes") } : undefined}>
        {next ? (
          <article data-press="card" className="rounded-[32px] bg-soft p-2">
            <button onClick={() => open(next.id, "next")} className="block w-full rounded-[24px] text-left">
              <Photo url={next.photoUrl} layoutId={`next-${next.id}`} radius={24} />
              <span className="block px-3 pt-4 pb-3">
                <h3 className="text-[28px] leading-tight font-bold tracking-tight text-balance break-words">{next.name}</h3>
                <span className="mt-1 mb-3 block text-mute">{[formatKey(dayKey(next.date!)), next.time, next.location?.address.split(",")[0]].filter(Boolean).join(" · ")}</span>
                <Countdown to={planMoment(next)!} exact={!!next.time} />
              </span>
            </button>
          </article>
        ) : (
          <Empty action={<Pill onClick={() => (ideas.length ? go("planes") : addPlan())}>{ideas.length ? "Elegir una idea" : "Crear un plan"}</Pill>}>
            {ideas.length ? `No hay nada con fecha, pero tienen ${ideas.length} ${ideas.length === 1 ? "idea guardada" : "ideas guardadas"}.` : "Todavía no hay planes."}
          </Empty>
        )}
        {later.length === 1 && <PlanRow plan={later[0]} origin="strip" note={formatKey(dayKey(later[0].date!))} className="bg-soft" open={open} />}
        {later.length > 1 && (
          <div className={`mt-3 ${strip}`}>
            {later.map((p) => (
              <button key={p.id} onClick={() => open(p.id, "strip")} data-press="card" className="w-[46%] shrink-0 snap-start rounded-[28px] bg-soft p-2 text-left">
                <Photo url={p.photoUrl} layoutId={`strip-${p.id}`} radius={20} />
                <span className="block px-2 pt-2 pb-1"><span className="block truncate font-semibold">{p.name}</span><span className="text-sm text-mute">{formatKey(dayKey(p.date!))}</span></span>
              </button>
            ))}
          </div>
        )}
        {meeting && meetingAhead && (
          <button onClick={onMeeting} data-press="card" className="mt-3 flex min-h-18 w-full items-center justify-between gap-3 rounded-[28px] bg-ink px-5 py-3 text-left text-white">
            <span><span className="block font-semibold">Próximo encuentro</span><span className="text-sm opacity-75">{formatKey(meetingKey!)}</span></span>
            <span className="text-2xl font-bold">{meetingDays > 1 ? `${meetingDays} días` : meetingDays ? "Mañana" : "Hoy"}</span>
          </button>
        )}
        {overdue.map((p) => <PlanRow key={p.id} plan={p} origin="due" note="¿Ya lo hicieron? Puntúenlo" className="bg-tint [&_small]:text-brand" open={open} />)}
      </Section>

      <Section title="Wishlist" action={wishes.length ? { label: "Ver todo", onClick: () => go("wishlist") } : undefined}>
        {wishes.length ? (
          <div className={strip}>
            {wishes.slice(0, 8).map((w) => (
              <button key={w.id} onClick={() => openItem("wishlist", w.id)} data-press="card" className="w-[42%] shrink-0 snap-start rounded-[28px] bg-soft p-2 text-left">
                <Collage urls={itemImages(w)} layoutId={`item-home-${w.id}`} radius={20} />
                <span className="mt-2 block truncate px-2 font-semibold">{w.name}</span>
                <span className="block truncate px-2 pb-1 text-sm text-mute">{[w.addedBy === me?.uid ? "Tuyo" : partner?.name, itemPrice(w) !== null && formatPrice(itemPrice(w)!)].filter(Boolean).join(" · ")}</span>
              </button>
            ))}
          </div>
        ) : <p className="text-mute">Lo que les gustaría que les regalen.</p>}
        <Cta id="home-wishlist" className="mt-4" onClick={(from) => addItem("wishlist", from)}>Agregar un deseo</Cta>
      </Section>

      <Section title="Compras" action={pending.length ? { label: total ? formatPrice(total) : "Ver todo", onClick: () => go("compras") } : undefined}>
        {pending.length ? pending.slice(0, 4).map((i) => <ShoppingRow key={i.id} item={i} coupleId={coupleId} uid={me?.uid ?? ""} origin="home" onOpen={() => openItem("shopping", i.id)} />)
          : <p className="text-mute">Lo que quieren comprar entre los dos.</p>}
        <Cta id="home-shopping" className="mt-4" onClick={(from) => addItem("shopping", from)}>Agregar a la lista</Cta>
      </Section>

      <Section title="Calendario">
        <Calendar plans={activities} galleries={data.galleries} meeting={meetingKey} onOpen={open} onAdd={addPlan} />
      </Section>
    </>
  )
}

function PlanRow({ plan, origin, note, className, open }: { plan: Activity; origin: string; note: string; className: string; open: (id: string, origin: string) => void }) {
  return (
    <button onClick={() => open(plan.id, origin)} data-press="card" className={`mt-3 flex w-full items-center gap-3 rounded-[28px] p-2 text-left ${className}`}>
      <span className="w-16 shrink-0"><Photo url={plan.photoUrl} layoutId={`${origin}-${plan.id}`} radius={20} /></span>
      <span className="min-w-0 flex-1 pr-3"><span className="block truncate font-semibold">{plan.name}</span><small className="text-sm text-mute">{note}</small></span>
    </button>
  )
}
