import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AlertCircle, CalendarPlus, ChevronLeft, ChevronRight, MessageCircle } from 'lucide-react'
import { useDB, useStore } from '../data/store'
import { Button, Card, EmptyState, IconButton, PageHeader, Segmented, cx } from '../components/ui'
import AppointmentSheet, { reminderText } from '../components/AppointmentSheet'
import { fmtMonth, fmtTime, fullName, relativeDays, toISODate, waLink } from '../lib/format'
import { athleteById, staleAthletes } from '../lib/selectors'
import type { Appointment } from '../lib/types'

type View = 'dia' | 'semana' | 'mes'
const startOfWeek = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)) // lunes
  return x
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const sameDay = (iso: string, d: Date) => toISODate(new Date(iso)) === toISODate(d)

export default function Agenda() {
  const db = useDB()
  const profile = useStore((s) => s.profile)
  const [params] = useSearchParams()
  const [view, setView] = useState<View>('dia')
  const [cursor, setCursor] = useState(() => new Date())
  const [edit, setEdit] = useState<Appointment | 'new' | null>(params.get('nueva') ? 'new' : null)
  const [newDate, setNewDate] = useState<string | undefined>()
  const [newAthlete, setNewAthlete] = useState<string | undefined>()

  const appts = useMemo(() => [...db.appointments].sort((a, b) => a.starts_at.localeCompare(b.starts_at)), [db.appointments])
  const stale = useMemo(() => staleAthletes(db, profile?.stale_weeks ?? 6), [db, profile?.stale_weeks])
  const now = new Date().toISOString()

  const move = (n: number) => setCursor((c) => (view === 'dia' ? addDays(c, n) : view === 'semana' ? addDays(c, 7 * n) : new Date(c.getFullYear(), c.getMonth() + n, 1)))
  const title =
    view === 'dia'
      ? cursor.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
      : view === 'semana'
        ? `Semana del ${startOfWeek(cursor).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`
        : fmtMonth(cursor)

  const item = (ap: Appointment, compact = false) => {
    const a = athleteById(db, ap.athlete_id)
    const past = ap.starts_at < now
    return (
      <li key={ap.id} className={cx('flex items-center gap-3 bg-surface rounded-lg border border-line', compact ? 'p-2' : 'p-3', past && 'bg-surface-2')}>
        <span aria-hidden className={cx('w-1 self-stretch rounded-full', ap.type === 'medicion' ? 'bg-accent' : 'bg-ink-2')} />
        <button onClick={() => setEdit(ap)} className="flex-1 text-left min-h-11 min-w-0">
          <p className="font-semibold truncate">
            <span className="num">{fmtTime(ap.starts_at)}</span> · {a ? fullName(a) : 'Atleta eliminado'}
          </p>
          <p className="text-sm text-ink-2">
            {ap.type === 'medicion' ? 'Medición' : 'Seguimiento'} · {ap.duration_min} min
          </p>
        </button>
        {!compact && !past && a?.phone && (
          <a href={waLink(a.phone, reminderText(a, ap))} target="_blank" rel="noreferrer" aria-label={`Enviar recordatorio a ${a.first_name} por WhatsApp`} className="size-11 grid place-items-center rounded-md border border-control hover:bg-surface-2">
            <MessageCircle className="size-5" />
          </a>
        )}
      </li>
    )
  }

  const dayList = (d: Date) => appts.filter((a) => sameDay(a.starts_at, d))

  return (
    <div className="space-y-4">
      <PageHeader
        title="Agenda"
        actions={
          <Button onClick={() => { setNewDate(toISODate(cursor)); setNewAthlete(undefined); setEdit('new') }}>
            <CalendarPlus aria-hidden className="size-5" /> <span className="hidden sm:inline">Nueva cita</span><span className="sm:hidden">Nueva</span>
          </Button>
        }
      />
      <Segmented label="Vista" hideLabel value={view} options={[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']]} onChange={setView} />

      <div className="flex items-center gap-1">
        <IconButton label="Anterior" onClick={() => move(-1)}>
          <ChevronLeft />
        </IconButton>
        <h2 className="flex-1 text-center font-extrabold first-letter:uppercase" aria-live="polite">
          {title}
        </h2>
        <IconButton label="Siguiente" onClick={() => move(1)}>
          <ChevronRight />
        </IconButton>
        <Button variant="ghost" onClick={() => setCursor(new Date())}>
          Hoy
        </Button>
      </div>

      {view === 'dia' &&
        (dayList(cursor).length ? (
          <ol className="space-y-2">{dayList(cursor).map((a) => item(a))}</ol>
        ) : (
          <Card>
            <EmptyState title="Día libre" action={<Button variant="secondary" onClick={() => { setNewDate(toISODate(cursor)); setEdit('new') }}>Programar una cita</Button>}>
              No hay citas este día.
            </EmptyState>
          </Card>
        ))}

      {view === 'semana' && (
        <div className="grid gap-3 lg:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(cursor), i)).map((d) => {
            const list = dayList(d)
            const today = toISODate(d) === toISODate(new Date())
            return (
              <section key={d.toISOString()} aria-label={d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })}>
                <button onClick={() => { setCursor(d); setView('dia') }} className={cx('w-full text-left min-h-11 font-semibold flex items-baseline gap-2 lg:block', today && 'text-accent-ink')}>
                  <span className="first-letter:uppercase">{d.toLocaleDateString('es-ES', { weekday: 'short' })}</span> <span className="num text-xl font-extrabold">{d.getDate()}</span>
                  <span className="text-ink-2 text-sm font-medium lg:hidden">{list.length ? `${list.length} citas` : 'libre'}</span>
                </button>
                {list.length > 0 && <ol className="space-y-1.5 mt-1">{list.map((a) => item(a, true))}</ol>}
              </section>
            )
          })}
        </div>
      )}

      {view === 'mes' && (
        <div>
          <div className="grid grid-cols-7 text-center text-xs font-semibold text-ink-2 mb-1" aria-hidden>
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {(() => {
              const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
              const start = startOfWeek(first)
              return Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((d) => {
                const list = dayList(d)
                const inMonth = d.getMonth() === cursor.getMonth()
                const today = toISODate(d) === toISODate(new Date())
                return (
                  <button
                    key={d.toISOString()}
                    onClick={() => { setCursor(d); setView('dia') }}
                    aria-label={`${d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}: ${list.length ? list.length + ' citas' : 'sin citas'}`}
                    className={cx('aspect-square min-h-11 rounded-md flex flex-col items-center justify-center gap-1 num hover:bg-surface-2', !inMonth && 'opacity-40', today && 'ring-2 ring-accent', list.length > 0 && 'bg-surface border border-line')}
                  >
                    <span className="font-semibold">{d.getDate()}</span>
                    {list.length > 0 && <span className="text-[11px] font-extrabold text-accent-ink leading-none">{list.length}</span>}
                  </button>
                )
              })
            })()}
          </div>
        </div>
      )}

      <section aria-labelledby="avisos" className="pt-2">
        <h2 id="avisos" className="font-extrabold mb-2 flex items-center gap-2">
          <AlertCircle aria-hidden className="size-5 text-warn" /> Sin medición en más de {profile?.stale_weeks ?? 6} semanas
        </h2>
        {stale.length === 0 ? (
          <p className="text-ink-2">Nadie pendiente. Puedes cambiar el plazo en Ajustes.</p>
        ) : (
          <ul className="space-y-2">
            {stale.map(({ athlete: a, last }) => (
              <li key={a.id} className="flex items-center gap-3 bg-surface rounded-lg border border-line p-3">
                <Link to={`/atletas/${a.id}`} className="flex-1 min-w-0 min-h-11">
                  <p className="font-semibold truncate">{fullName(a)}</p>
                  <p className="text-sm text-ink-2">{last ? `Última medición ${relativeDays(last.measured_at)}` : 'Nunca medido'}</p>
                </Link>
                <Button variant="secondary" onClick={() => { setNewAthlete(a.id); setNewDate(undefined); setEdit('new') }}>
                  Citar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AppointmentSheet open={edit !== null} appointment={edit === 'new' ? null : edit} date={newDate} athleteId={edit === 'new' ? newAthlete : undefined} onClose={() => setEdit(null)} />
    </div>
  )
}
