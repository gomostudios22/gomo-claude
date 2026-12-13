import { useMemo } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, CalendarPlus, ChevronRight, Ruler, UserPlus } from 'lucide-react'
import { useDB, useStore } from '../data/store'
import { Avatar, Card, CountUp, EmptyState, PaymentBadge } from '../components/ui'
import { Delta } from '../components/metrics'
import { fmtEur, fmtMonth, fmtTime, fmtWeekday, fullName, relativeDays, todayISO } from '../lib/format'
import { athleteById, debtors, effectiveStatus, measurementsOf, staleAthletes, valueOf } from '../lib/selectors'

export default function Home() {
  const db = useDB()
  const profile = useStore((s) => s.profile)
  const today = todayISO()
  const weeks = profile?.stale_weeks ?? 6

  const d = useMemo(() => {
    const appts = db.appointments.filter((a) => a.starts_at.slice(0, 10) === today || new Date(a.starts_at).toDateString() === new Date().toDateString()).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    const month = today.slice(0, 7)
    const monthPays = db.payments.filter((p) => p.due_date.slice(0, 7) === month)
    const income = db.payments.filter((p) => p.paid_at?.slice(0, 7) === month).reduce((s, p) => s + p.amount, 0)
    const expected = monthPays.reduce((s, p) => s + p.amount, 0)
    const pending = db.payments.filter((p) => effectiveStatus(p) !== 'pagado').sort((a, b) => a.due_date.localeCompare(b.due_date))
    const stale = staleAthletes(db, weeks)
    const progress = db.athletes
      .map((a) => {
        const ms = measurementsOf(db, a.id)
        return { a, last: ms.at(-1), prev: ms.at(-2) }
      })
      .filter((x) => x.last && x.prev)
      .sort((x, y) => y.last!.measured_at.localeCompare(x.last!.measured_at))
      .slice(0, 4)
    return { appts, income, expected, pending, stale, progress, debt: debtors(db) }
  }, [db, today, weeks])

  const now = new Date().toISOString()
  const name = profile?.display_name?.split(' ')[0]
  const nextAppt = d.appts.find((a) => a.starts_at >= now)
  const nextAthlete = nextAppt ? athleteById(db, nextAppt.athlete_id) : undefined
  const pct = Math.min(100, Math.round((d.income / Math.max(d.expected, 1)) * 100))

  return (
    <div className="space-y-8 pt-4 lg:pt-8 stagger">
      <section aria-labelledby="saludo" className="relative overflow-hidden rounded-xl bg-hero shadow-glow p-6 sm:p-8">
        <div aria-hidden className="contours contours-move absolute inset-0" />
        <div aria-hidden className="float absolute -right-10 -bottom-16 size-56 rounded-full bg-lime/25 blur-3xl" />
        <div className="relative">
          <p className="text-white/85 first-letter:uppercase">{fmtWeekday(today)}</p>
          <h1 id="saludo" className="text-4xl sm:text-5xl font-extrabold leading-[0.95] mt-1">{name ? `Hola, ${name}` : 'Hoy'}</h1>
          {nextAppt ? (
            <Link to={nextAthlete ? `/atletas/${nextAthlete.id}` : '/agenda'} className="mt-4 inline-flex items-center gap-2 min-h-11 rounded-full bg-white text-night pl-4 pr-3 font-semibold shadow-2 hover:scale-[1.02] transition-transform">
              <span className="num font-display font-bold">{fmtTime(nextAppt.starts_at)}</span>
              <span className="truncate max-w-[16ch] sm:max-w-none">{nextAthlete ? fullName(nextAthlete) : 'Próxima cita'}</span>
              <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          ) : (
            <p className="mt-4 text-white/85">No te quedan más citas hoy.</p>
          )}
          <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            {[
              ['Citas hoy', <CountUp key="c" value={d.appts.length} />],
              ['Cobrado', <CountUp key="i" value={d.income} format={(n) => fmtEur(Math.round(n))} />],
              ['Por cobrar', <CountUp key="p" value={d.pending.length} />],
            ].map(([k, v]) => (
              <div key={k as string} className="min-w-0 rounded-lg bg-white/14 backdrop-blur-sm ring-1 ring-white/20 px-3 py-3">
                <dt className="text-xs sm:text-sm text-white/85 font-medium">{k}</dt>
                <dd className="num font-display text-[1.35rem] min-[400px]:text-2xl sm:text-3xl font-bold mt-0.5 whitespace-nowrap">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-3">
            <div className="flex-1 h-2 rounded-full bg-white/20 overflow-hidden" role="progressbar" aria-label={`Cobrado de ${fmtMonth(new Date())}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
              <div className="h-full rounded-full bg-lime transition-[width] duration-1000" style={{ width: `${pct}%` }} />
            </div>
            <span className="num text-sm text-white/90 shrink-0">
              {pct} % de {fmtEur(d.expected)}
            </span>
          </div>
        </div>
      </section>

      {/* Citas de hoy: lo primero que se mira al llegar a la consulta */}
      <section aria-labelledby="hoy">
        <div className="flex items-baseline justify-between mb-2">
          <h2 id="hoy" className="text-xl font-bold">
            Citas de hoy <span className="text-ink-2 font-medium num">({d.appts.length})</span>
          </h2>
          <Link to="/agenda" className="text-sm font-semibold text-accent-ink min-h-11 inline-flex items-center">
            Agenda completa
          </Link>
        </div>
        {d.appts.length === 0 ? (
          <Card>
            <EmptyState icon={<CalendarPlus />} title="No tienes citas hoy" action={<Link to="/agenda?nueva=1" className="font-semibold text-accent-ink">Programar una cita</Link>}>
              Aprovecha para revisar los atletas sin medición reciente.
            </EmptyState>
          </Card>
        ) : (
          <ol className="bg-surface rounded-lg border border-line/70 shadow-1 divide-y divide-line overflow-hidden">
            {d.appts.map((ap) => {
              const a = athleteById(db, ap.athlete_id)
              const past = ap.starts_at < now
              return (
                <li key={ap.id}>
                  <Link to={a ? `/atletas/${a.id}` : '/agenda'} className="flex items-center gap-4 px-4 py-3 min-h-16 hover:bg-surface-2">
                    <time dateTime={ap.starts_at} className={'num font-display text-lg font-bold w-[4.5rem] shrink-0 text-center rounded-full py-1.5 ' + (past ? 'bg-surface-2 text-ink-2' : ap.id === nextAppt?.id ? 'bg-hero text-white shadow-glow' : 'bg-accent/10 text-accent-ink')}>
                      {fmtTime(ap.starts_at)}
                    </time>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold truncate">{a ? fullName(a) : 'Atleta eliminado'}</p>
                      <p className="text-sm text-ink-2">
                        {ap.type === 'medicion' ? 'Medición' : 'Seguimiento'} · {ap.duration_min} min{past ? ' · ya pasada' : ''}
                      </p>
                    </div>
                    {ap.type === 'medicion' && a && !past && <Ruler aria-label="Toca medir" className="size-5 text-accent-ink shrink-0" />}
                    <ChevronRight aria-hidden className="size-5 text-ink-2 shrink-0" />
                  </Link>
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <div>
        {/* Pagos pendientes */}
        <Card className="p-5">
          <h2 className="text-xl font-bold">Pagos pendientes</h2>
          {d.pending.length === 0 ? (
            <p className="mt-2 font-semibold">Todo cobrado. Nadie te debe nada.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {d.pending.slice(0, 4).map((p) => {
                const a = athleteById(db, p.athlete_id)
                return (
                  <li key={p.id}>
                    <Link to={`/atletas/${p.athlete_id}?tab=pagos`} className="flex items-center gap-3 min-h-11 hover:bg-surface-2 -mx-2 px-2 rounded-md">
                      <span className="flex-1 truncate font-semibold">{a ? fullName(a) : '—'}</span>
                      <span className="num text-sm">{fmtEur(p.amount)}</span>
                      <PaymentBadge status={effectiveStatus(p)} small />
                    </Link>
                  </li>
                )
              })}
              {d.pending.length > 4 && <li className="text-sm text-ink-2 pt-1">y {d.pending.length - 4} más</li>}
            </ul>
          )}
        </Card>
      </div>

      {/* Sin medición reciente */}
      <section aria-labelledby="sinmedir">
        <h2 id="sinmedir" className="text-xl font-bold mb-2">
          Sin medir en más de {weeks} semanas <span className="text-ink-2 font-medium num">({d.stale.length})</span>
        </h2>
        {d.stale.length === 0 ? (
          <Card className="p-4 text-ink-2">Todos tus atletas activos tienen una medición reciente.</Card>
        ) : (
          <ul className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
            {d.stale.map(({ athlete: a, last }) => (
              <li key={a.id} className="shrink-0 w-56">
                <Card className="p-4 h-full flex flex-col gap-3 lift relative overflow-hidden">
                  <div aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-hot to-accent-2" />
                  <div className="flex items-center gap-3">
                    <Avatar name={fullName(a)} path={a.photo_path} size={40} />
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{fullName(a)}</p>
                      <p className="text-sm text-ink-2">{last ? `Última ${relativeDays(last.measured_at)}` : 'Nunca medido'}</p>
                    </div>
                  </div>
                  <Link to={`/atletas/${a.id}/medir`} className="mt-auto inline-flex items-center justify-center gap-2 min-h-11 rounded-full bg-ink text-bg font-semibold text-sm hover:opacity-90">
                    <Ruler aria-hidden className="size-4" /> Medir ahora
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Últimos progresos */}
      <section aria-labelledby="progresos">
        <h2 id="progresos" className="text-xl font-bold mb-2">
          Últimos progresos
        </h2>
        {d.progress.length === 0 ? (
          <Card>
            <EmptyState icon={<UserPlus />} title="Aún no hay progresos" action={<Link to="/atletas/nuevo" className="font-semibold text-accent-ink">Dar de alta un atleta</Link>}>
              Aparecerán aquí cuando un atleta tenga dos mediciones.
            </EmptyState>
          </Card>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {d.progress.map(({ a, last, prev }) => (
              <li key={a.id}>
                <Link to={`/atletas/${a.id}?tab=comparativas`} className="block bg-surface rounded-lg border border-line/70 shadow-1 p-4 lift">
                  <div className="flex items-center gap-3">
                    <Avatar name={fullName(a)} path={a.photo_path} size={36} />
                    <p className="font-semibold flex-1 truncate">{fullName(a)}</p>
                    <span className="text-sm text-ink-2">{relativeDays(last!.measured_at)}</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    {(['weight', 'fat_pct'] as const).map((k) => (
                      <div key={k}>
                        <dt className="text-xs text-ink-2 font-semibold">{k === 'weight' ? 'Peso' : 'Grasa corporal'}</dt>
                        <dd>
                          <Delta group="composition" mkey={k} goal={a.goal} from={valueOf(prev, 'composition', k)} to={valueOf(last, 'composition', k)} size="sm" />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {d.debt.length > 0 && (
        <p className="text-sm text-ink-2">
          Tienes {d.debt.length} {d.debt.length === 1 ? 'atleta' : 'atletas'} con pagos vencidos.{' '}
          <Link to="/cobros?vista=morosos" className="font-semibold text-accent-ink underline">
            Ver morosos
          </Link>
        </p>
      )}
    </div>
  )
}
