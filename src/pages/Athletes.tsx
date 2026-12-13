import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Plus, Search, Users, X } from 'lucide-react'
import { useDB } from '../data/store'
import { Avatar, EmptyState, PageHeader, PaymentBadge, Select, cx } from '../components/ui'
import { GOAL_LABEL } from '../lib/metrics'
import { fmtDateShort, fmtTime, fullName, relativeDays } from '../lib/format'
import { athletePayStatus, lastMeasurement, nextAppointment } from '../lib/selectors'
import type { Goal } from '../lib/types'

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export default function Athletes() {
  const db = useDB()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q)
  const estado = params.get('estado') ?? 'activos'
  const objetivo = params.get('objetivo') ?? 'todos'
  const pago = params.get('pago') ?? 'todos'
  const cita = params.get('cita') ?? 'todas'
  const setF = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    p.set(k, v)
    setParams(p, { replace: true })
  }

  const rows = useMemo(() => {
    const week = new Date(Date.now() + 7 * 86400000).toISOString()
    return db.athletes
      .map((a) => ({ a, last: lastMeasurement(db, a.id), pay: athletePayStatus(db, a.id), next: nextAppointment(db, a.id) }))
      .filter(({ a, pay, next }) => {
        if (estado === 'activos' && !a.active) return false
        if (estado === 'inactivos' && a.active) return false
        if (objetivo !== 'todos' && a.goal !== objetivo) return false
        if (pago !== 'todos' && pay !== pago) return false
        if (cita === 'semana' && !(next && next.starts_at <= week)) return false
        if (cita === 'sin' && next) return false
        if (dq && !norm(`${fullName(a)} ${a.sport}`).includes(norm(dq))) return false
        return true
      })
      .sort((x, y) => x.a.first_name.localeCompare(y.a.first_name, 'es'))
  }, [db, estado, objetivo, pago, cita, dq])

  const filtered = estado !== 'activos' || objetivo !== 'todos' || pago !== 'todos' || cita !== 'todas'

  return (
    <div>
      <PageHeader
        title="Atletas"
        subtitle={<span className="num">{rows.length} de {db.athletes.length}</span>}
        actions={
          <Link to="/atletas/nuevo" className="hidden sm:inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-hero text-white font-semibold shadow-glow lift">
            <Plus aria-hidden className="size-5" /> Nuevo atleta
          </Link>
        }
      />

      <div className="sticky top-0 z-20 bg-bg/95 backdrop-blur -mx-4 px-4 pb-3 pt-1 space-y-3">
        <div className="relative">
          <Search aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-ink-2" />
          <label htmlFor="buscar" className="sr-only">
            Buscar atleta
          </label>
          <input id="buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o deporte" className="w-full min-h-13 rounded-full bg-surface shadow-1 border border-control pl-11 pr-11 text-base focus:outline-none focus-visible:outline-3 focus-visible:outline-accent" />
          {q && (
            <button onClick={() => setQ('')} aria-label="Borrar búsqueda" className="absolute right-1 top-1/2 -translate-y-1/2 size-11 grid place-items-center text-ink-2">
              <X className="size-5" />
            </button>
          )}
        </div>
        <details className="group">
          <summary className="list-none cursor-pointer inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-accent-ink [&::-webkit-details-marker]:hidden">
            Filtros{filtered && <span className="rounded-full bg-accent text-on-accent text-xs px-2 py-0.5">activos</span>}
          </summary>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <Select label="Estado" value={estado} onChange={(e) => setF('estado', e.target.value)} options={[['activos', 'Activos'], ['inactivos', 'Inactivos'], ['todos', 'Todos']]} />
            <Select label="Objetivo" value={objetivo} onChange={(e) => setF('objetivo', e.target.value)} options={[['todos', 'Todos'], ...(Object.entries(GOAL_LABEL) as [Goal, string][])]} />
            <Select label="Pago" value={pago} onChange={(e) => setF('pago', e.target.value)} options={[['todos', 'Todos'], ['pagado', 'Pagado'], ['pendiente', 'Pendiente'], ['vencido', 'Vencido'], ['sin_plan', 'Sin plan']]} />
            <Select label="Próxima cita" value={cita} onChange={(e) => setF('cita', e.target.value)} options={[['todas', 'Todas'], ['semana', 'En 7 días'], ['sin', 'Sin cita']]} />
          </div>
        </details>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title={db.athletes.length ? 'Ningún atleta coincide' : 'Aún no tienes atletas'}
          action={
            db.athletes.length ? (
              <button className="font-semibold text-accent-ink min-h-11" onClick={() => { setQ(''); setParams({}, { replace: true }) }}>
                Quitar búsqueda y filtros
              </button>
            ) : (
              <Link to="/atletas/nuevo" className="font-semibold text-accent-ink">Dar de alta el primero</Link>
            )
          }
        >
          {db.athletes.length ? 'Prueba con otro nombre o quita algún filtro.' : 'Da de alta a tu primer atleta para empezar a registrar mediciones.'}
        </EmptyState>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2 stagger">
          {rows.map(({ a, last, pay, next }) => (
            <li key={a.id}>
              <Link to={`/atletas/${a.id}`} className={cx('flex items-center gap-3 bg-surface rounded-lg border p-3 min-h-18 shadow-1 lift', a.active ? 'border-line/70' : 'border-dashed border-control')}>
                <Avatar name={fullName(a)} path={a.photo_path} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-bold leading-tight truncate">{fullName(a)}</p>
                  <p className="text-sm text-ink-2 truncate">
                    {a.sport} · {GOAL_LABEL[a.goal]}
                  </p>
                  <p className="text-xs text-ink-2 mt-0.5 truncate">
                    {last ? `Medido ${relativeDays(last.measured_at)}` : 'Sin mediciones'}
                    {next && ` · Cita ${fmtDateShort(next.starts_at)} ${fmtTime(next.starts_at)}`}
                  </p>
                </div>
                <PaymentBadge status={pay} small />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link to="/atletas/nuevo" aria-label="Nuevo atleta" className="sm:hidden fixed right-4 bottom-[6.5rem] z-30 size-14 rounded-full bg-hero text-white grid place-items-center shadow-glow active:scale-95 transition">
        <Plus className="size-7" />
      </Link>
    </div>
  )
}
