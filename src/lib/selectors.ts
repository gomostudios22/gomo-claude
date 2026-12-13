import type { Athlete, DB, Measurement, Payment, PayStatus } from './types'
import { daysBetween, todayISO } from './format'
import type { MetricGroup } from './metrics'

export const measurementsOf = (db: DB, athleteId: string) =>
  db.measurements.filter((m) => m.athlete_id === athleteId).sort((a, b) => a.measured_at.localeCompare(b.measured_at))

export const lastMeasurement = (db: DB, athleteId: string): Measurement | undefined => measurementsOf(db, athleteId).at(-1)

export const valueOf = (m: Measurement | undefined, group: MetricGroup, key: string): number | null => {
  if (!m) return null
  const v = (m[group] as Record<string, number | null | undefined>)[key]
  return v == null ? null : v
}

/** Un pago pendiente cuya fecha ya pasó cuenta como vencido aunque no se haya marcado. */
export const effectiveStatus = (p: Payment, today = todayISO()): PayStatus =>
  p.status === 'pagado' ? 'pagado' : p.due_date < today ? 'vencido' : p.status

export function athletePayStatus(db: DB, athleteId: string): PayStatus | 'sin_plan' {
  const pays = db.payments.filter((p) => p.athlete_id === athleteId)
  if (!pays.length) return db.plans.some((p) => p.athlete_id === athleteId && p.active) ? 'pendiente' : 'sin_plan'
  const st = pays.map((p) => effectiveStatus(p))
  if (st.includes('vencido')) return 'vencido'
  const month = todayISO().slice(0, 7)
  const current = pays.filter((p) => p.due_date.slice(0, 7) === month)
  if (current.some((p) => effectiveStatus(p) === 'pendiente')) return 'pendiente'
  return 'pagado'
}

export function nextAppointment(db: DB, athleteId: string) {
  const now = new Date().toISOString()
  return db.appointments.filter((a) => a.athlete_id === athleteId && a.starts_at >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0]
}

export function staleAthletes(db: DB, weeks: number) {
  const t = todayISO()
  return db.athletes
    .filter((a) => a.active)
    .map((a) => ({ athlete: a, last: lastMeasurement(db, a.id) }))
    .filter(({ last }) => !last || daysBetween(last.measured_at, t) > weeks * 7)
    .sort((a, b) => (a.last?.measured_at ?? '').localeCompare(b.last?.measured_at ?? ''))
}

export function debtors(db: DB) {
  const t = todayISO()
  const byAthlete = new Map<string, { athlete: Athlete; payments: Payment[]; total: number; oldest: string }>()
  for (const p of db.payments) {
    if (effectiveStatus(p) !== 'vencido') continue
    const a = db.athletes.find((x) => x.id === p.athlete_id)
    if (!a) continue
    const e = byAthlete.get(a.id) ?? { athlete: a, payments: [], total: 0, oldest: p.due_date }
    e.payments.push(p)
    e.total += p.amount
    if (p.due_date < e.oldest) e.oldest = p.due_date
    byAthlete.set(a.id, e)
  }
  return [...byAthlete.values()].map((d) => ({ ...d, days: daysBetween(d.oldest, t) })).sort((a, b) => b.days - a.days)
}

export const athleteById = (db: DB, id: string) => db.athletes.find((a) => a.id === id)
