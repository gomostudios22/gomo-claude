import { useMemo, useState } from 'react'
import { CalendarPlus, MessageCircle } from 'lucide-react'
import { useDB } from '../../data/store'
import { Button, EmptyState } from '../../components/ui'
import AppointmentSheet, { reminderText } from '../../components/AppointmentSheet'
import { fmtDate, fmtTime, waLink } from '../../lib/format'
import type { Appointment, Athlete } from '../../lib/types'

export default function Appointments({ athlete: a }: { athlete: Athlete }) {
  const db = useDB()
  const [edit, setEdit] = useState<Appointment | 'new' | null>(null)
  const list = useMemo(() => db.appointments.filter((x) => x.athlete_id === a.id).sort((x, y) => y.starts_at.localeCompare(x.starts_at)), [db, a.id])
  const now = new Date().toISOString()
  const upcoming = list.filter((x) => x.starts_at >= now).reverse()
  const past = list.filter((x) => x.starts_at < now)
  const row = (ap: Appointment) => (
    <li key={ap.id} className="flex items-center gap-3 bg-surface rounded-lg border border-line p-3">
      <button onClick={() => setEdit(ap)} className="flex-1 text-left min-h-11">
        <p className="font-semibold">{fmtDate(ap.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtTime(ap.starts_at)}</p>
        <p className="text-sm text-ink-2">{ap.type === 'medicion' ? 'Medición' : 'Seguimiento'} · {ap.duration_min} min</p>
      </button>
      {ap.starts_at >= now && a.phone && (
        <a href={waLink(a.phone, reminderText(a, ap))} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-md border border-control text-sm font-semibold hover:bg-surface-2">
          <MessageCircle aria-hidden className="size-4" /> Recordar
        </a>
      )}
    </li>
  )
  return (
    <div className="space-y-5">
      <Button variant="secondary" onClick={() => setEdit('new')}><CalendarPlus aria-hidden className="size-5" /> Nueva cita</Button>
      {list.length === 0 && <EmptyState title="Sin citas" >Programa la próxima medición o seguimiento.</EmptyState>}
      {upcoming.length > 0 && <section><h2 className="font-extrabold mb-2">Próximas</h2><ul className="space-y-2">{upcoming.map(row)}</ul></section>}
      {past.length > 0 && <section><h2 className="font-extrabold mb-2">Anteriores</h2><ul className="space-y-2">{past.slice(0, 10).map(row)}</ul></section>}
      <AppointmentSheet open={edit !== null} appointment={edit === 'new' ? null : edit} athleteId={a.id} onClose={() => setEdit(null)} />
    </div>
  )
}
