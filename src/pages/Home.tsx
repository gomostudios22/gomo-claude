import { useMemo } from 'react'
import { Link } from 'react-router'
import { CalendarPlus, ChevronRight, Ruler, UserPlus } from 'lucide-react'
import { loadExample, useDB, useStore } from '../data/store'
import { Avatar, Card, CountUp, EmptyState, PaymentBadge, toast } from '../components/ui'
import Shader from '../components/Shader'
import { Delta } from '../components/metrics'
import { fmtEur, fmtTime, fmtWeekday, fullName, relativeDays, todayISO } from '../lib/format'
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
  const empty = db.athletes.length === 0

  return (
    <div className="space-y-6 pt-4 lg:pt-8 stagger">
      <section aria-labelledby="saludo" className="relative overflow-hidden rounded-xl border border-line">
        <Shader className="absolute inset-0" />
        <div className="relative p-6 sm:p-8">
          <p className="text-ink-2 first-letter:uppercase">{fmtWeekday(today)}</p>
          <h1 id="saludo" className="text-3xl sm:text-4xl font-semibold mt-1">{name ? `Hola, ${name}` : 'Hoy'}</h1>
          {nextAppt ? (
            <Link to={nextAthlete ? `/atletas/${nextAthlete.id}` : '/agenda'} className="mt-4 inline-flex items-center gap-2 min-h-11 rounded-md bg-surface/85 backdrop-blur pl-3 pr-2.5 font-medium border border-line hover:bg-surface">
              <span className="num font-semibold">{fmtTime(nextAppt.starts_at)}</span>
              <span className="truncate max-w-[16ch] sm:max-w-none">{nextAthlete ? fullName(nextAthlete) : 'Próxima cita'}</span>
              <ChevronRight aria-hidden className="size-4 text-ink-2" />
            </Link>
          ) : (
            <p className="mt-3 text-ink-2">{empty ? 'Bienvenido a tu consulta.' : 'No te quedan citas hoy.'}</p>
          )}
        </div>
      </section>

      {empty ? (
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Primeros pasos</h2>
          <ol className="mt-4 space-y-4">
            {[
              ['Da de alta a tu primer atleta', 'Datos básicos, objetivo y consentimiento RGPD.', <Link key="a" to="/atletas/nuevo" className="inline-flex items-center gap-2 min-h-11 px-4 rounded-md bg-accent text-on-accent font-medium"><UserPlus aria-hidden className="size-4" /> Nuevo atleta</Link>],
              ['Registra su primera medición', 'Peso, pliegues y perímetros. El % de grasa se calcula solo.', null],
              ['Programa la siguiente cita', 'Y envía el recordatorio por WhatsApp.', null],
            ].map(([t, d, action], i) => (
              <li key={i} className="flex gap-4">
                <span className="num grid place-items-center size-8 shrink-0 rounded-full bg-accent-soft text-accent-ink text-sm font-semibold">{i + 1}</span>
                <div className="min-w-0">
                  <p className="font-medium">{t}</p>
                  <p className="text-sm text-ink-2">{d}</p>
                  {action && <div className="mt-3">{action}</div>}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 pt-4 border-t border-line text-sm text-ink-2">
            ¿Solo quieres ver cómo funciona?{' '}
            <button className="font-medium text-accent-ink underline min-h-11" onClick={async () => { await loadExample(); toast.ok('Datos de ejemplo cargados') }}>
              Cargar datos de ejemplo
            </button>
          </p>
        </Card>
      ) : (
        <dl className="grid grid-cols-3 gap-3">
          {[
            ['Citas hoy', <CountUp key="c" value={d.appts.length} />],
            ['Cobrado este mes', <CountUp key="i" value={d.income} format={(n) => fmtEur(Math.round(n))} />],
            ['Pagos pendientes', <CountUp key="p" value={d.pending.length} />],
          ].map(([k, v]) => (
            <div key={k as string} className="min-w-0 rounded-lg bg-surface border border-line px-4 py-3">
              <dt className="text-xs sm:text-sm text-ink-2">{k}</dt>
              <dd className="num text-xl sm:text-2xl font-semibold mt-0.5 whitespace-nowrap">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {!empty && (<>
      {/* Citas de hoy: lo primero que se mira al llegar a la consulta */}
      <section aria-labelledby="hoy">
        <div className="flex items-baseline justify-between mb-2">
          <h2 id="hoy" className="text-lg font-semibold">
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
          <ol className="bg-surface rounded-lg border border-line divide-y divide-line overflow-hidden">
            {d.appts.map((ap) => {
              const a = athleteById(db, ap.athlete_id)
              const past = ap.starts_at < now
              return (
                <li key={ap.id}>
                  <Link to={a ? `/atletas/${a.id}` : '/agenda'} className="flex items-center gap-4 px-4 py-3 min-h-16 hover:bg-surface-2">
                    <time dateTime={ap.starts_at} className={'num text-lg font-semibold w-14 shrink-0 ' + (past ? 'text-ink-2' : ap.id === nextAppt?.id ? 'text-accent-ink' : '')}>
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
          <h2 className="text-lg font-semibold">Pagos pendientes</h2>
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
        <h2 id="sinmedir" className="text-lg font-semibold mb-2">
          Sin medir en más de {weeks} semanas <span className="text-ink-2 font-medium num">({d.stale.length})</span>
        </h2>
        {d.stale.length === 0 ? (
          <Card className="p-4 text-ink-2">Todos tus atletas activos tienen una medición reciente.</Card>
        ) : (
          <ul className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1">
            {d.stale.map(({ athlete: a, last }) => (
              <li key={a.id} className="shrink-0 w-56">
                <Card className="p-4 h-full flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={fullName(a)} path={a.photo_path} size={40} />
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{fullName(a)}</p>
                      <p className="text-sm text-ink-2">{last ? `Última ${relativeDays(last.measured_at)}` : 'Nunca medido'}</p>
                    </div>
                  </div>
                  <Link to={`/atletas/${a.id}/medir`} className="mt-auto inline-flex items-center justify-center gap-2 min-h-11 rounded-md border border-control font-medium text-sm hover:bg-surface-2">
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
        <h2 id="progresos" className="text-lg font-semibold mb-2">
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
                <Link to={`/atletas/${a.id}?tab=comparativas`} className="block bg-surface rounded-lg border border-line p-4 lift">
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
      </>)}
    </div>
  )
}
