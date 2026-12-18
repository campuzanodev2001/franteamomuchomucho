"use client"

import { Plus, Settings } from "lucide-react"
import { dayKey, daysSince, formatKey, localKey, planHasPassed, planMoment } from "@/lib/dates"
import { itemImage, itemPrice } from "@/lib/firestore/lists"
import type { CoupleData } from "@/lib/hooks/useCoupleData"
import type { ListName } from "@/lib/types"
import { formatPrice } from "@/lib/utils"
import { Calendar } from "./Calendar"
import { Countdown } from "./Countdown"
import { CoupleHeader } from "./CoupleHeader"
import { ShoppingRow } from "./Lists"
import { Logo } from "./Logo"
import { Photo } from "./shapes"
import { Cta, Empty, Pill, Section } from "./ui"
import { sortPlans, type View } from "./Plans"

const strip = "no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5"

export function Home({ data, coupleId, go, open, openItem, addPlan, addItem, onSettings, onMeeting }: {
  data: CoupleData; coupleId: string; go: (v: View) => void; open: (id: string, origin: string) => void
  openItem: (list: ListName, id: string) => void; addPlan: (day?: string) => void; addItem: (list: ListName, from: string) => void
  onSettings: (e: React.MouseEvent) => void; onMeeting: () => void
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
          <button onClick={onSettings} aria-label="Ajustes" className="-mr-2 grid size-12 place-items-center"><Settings size={24} /></button>
        </div>
        <h1 className="mt-5 text-[32px] leading-tight font-bold tracking-tight">Bienvenido, {me?.name}</h1>
      </header>
      {me && <CoupleHeader me={me} partner={partner} since={config?.since ?? null} coupleId={coupleId} />}

      <Section title="Próximo plan">
        {next ? (
          <article>
            <button onClick={() => open(next.id, "next")} className="block w-full text-left">
              <Photo url={next.photoUrl} layoutId={`next-${next.id}`} radius={32} />
              <h3 className="mt-4 text-[28px] leading-tight font-bold tracking-tight text-balance">{next.name}</h3>
              <p className="mt-1 text-mute">{[formatKey(dayKey(next.date!)), next.time, next.location?.address.split(",")[0]].filter(Boolean).join(" · ")}</p>
            </button>
            <div className="mt-4 flex items-center justify-between gap-3">
              <Countdown to={planMoment(next)!} exact={!!next.time} />
              <Pill onClick={() => open(next.id, "next")}>Ver plan</Pill>
            </div>
          </article>
        ) : (
          <Empty action={<Pill onClick={() => (ideas.length ? go("planes") : addPlan())}>{ideas.length ? "Elegir una idea" : "Crear un plan"}</Pill>}>
            {ideas.length ? `No hay nada con fecha, pero tienen ${ideas.length} ${ideas.length === 1 ? "idea guardada" : "ideas guardadas"}.` : "Todavía no hay planes."}
          </Empty>
        )}
        {overdue.map((p) => (
          <button key={p.id} onClick={() => open(p.id, "due")} className="mt-3 flex w-full items-center gap-3 rounded-[24px] bg-tint p-2 text-left">
            <span className="w-14 shrink-0"><Photo url={p.photoUrl} layoutId={`due-${p.id}`} radius={18} /></span>
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="text-sm text-brand">¿Ya lo hicieron? Puntúenlo</span></span>
          </button>
        ))}
      </Section>

      <Section title="Próximos planes" action={{ label: "Ver todos", onClick: () => go("planes") }}>
        <div className={strip}>
          {meeting && meetingAhead && (
            <button onClick={onMeeting} className="flex aspect-square w-[58%] shrink-0 snap-start flex-col self-start justify-between rounded-[28px] bg-ink p-5 text-left text-white">
              <span className="font-semibold">Próximo encuentro</span>
              <span><span className="block text-4xl font-bold">{meetingDays > 1 ? `${meetingDays} días` : meetingDays ? "Mañana" : "Hoy"}</span><span className="opacity-75">{formatKey(meetingKey!)}</span></span>
            </button>
          )}
          {later.map((p) => (
            <button key={p.id} onClick={() => open(p.id, "strip")} className="w-[58%] shrink-0 snap-start text-left">
              <Photo url={p.photoUrl} layoutId={`strip-${p.id}`} />
              <span className="mt-2 block truncate font-semibold">{p.name}</span>
              <span className="text-sm text-mute">{formatKey(dayKey(p.date!))}</span>
            </button>
          ))}
          <button onClick={() => addPlan()} className="grid aspect-square w-[58%] shrink-0 snap-start place-content-center justify-items-center gap-2 rounded-[28px] bg-soft font-semibold text-brand"><Plus /> Nuevo plan</button>
        </div>
        {!meetingAhead && <button onClick={onMeeting} className="mt-2 min-h-11 font-semibold text-brand">Poner fecha del próximo encuentro</button>}
      </Section>

      <Section title="Wishlist" action={wishes.length ? { label: "Ver todo", onClick: () => go("wishlist") } : undefined}>
        {wishes.length ? (
          <div className={strip}>
            {wishes.slice(0, 8).map((w) => (
              <button key={w.id} onClick={() => openItem("wishlist", w.id)} className="w-[38%] shrink-0 snap-start text-left">
                <Photo url={itemImage(w)} layoutId={`item-home-${w.id}`} radius={24} />
                <span className="mt-2 block truncate font-semibold">{w.name}</span>
                <span className="text-sm text-mute">{[w.addedBy === me?.uid ? "Tuyo" : partner?.name, itemPrice(w) !== null && formatPrice(itemPrice(w)!)].filter(Boolean).join(" · ")}</span>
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
        <Calendar plans={activities} meeting={meetingKey} onOpen={open} onAdd={addPlan} />
      </Section>
    </>
  )
}
