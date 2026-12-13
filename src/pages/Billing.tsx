import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Check, ChevronLeft, ChevronRight, Download, MessageCircle } from 'lucide-react'
import { useDB } from '../data/store'
import { Button, Card, EmptyState, IconButton, PageHeader, PaymentBadge, Segmented, cx } from '../components/ui'
import { useThemeColors } from '../components/metrics'
import { markPaid, paymentReminder } from './athlete/PlanPayments'
import { PAY_METHOD_LABEL } from '../lib/metrics'
import { fmtDate, fmtEur, fmtMonth, fullName, waLink } from '../lib/format'
import { athleteById, debtors, effectiveStatus } from '../lib/selectors'
import type { Payment } from '../lib/types'

type Vista = 'mes' | 'morosos' | 'ingresos'

function toCsv(rows: (string | number)[][]) {
  return '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')
}

export default function Billing() {
  const db = useDB()
  const c = useThemeColors()
  const [params, setParams] = useSearchParams()
  const vista = (params.get('vista') as Vista) || 'mes'
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const ym = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`

  const monthPays = useMemo(() => db.payments.filter((p) => p.due_date.startsWith(ym)).sort((a, b) => a.due_date.localeCompare(b.due_date)), [db.payments, ym])
  const totals = useMemo(() => {
    const t = { pagado: 0, pendiente: 0, vencido: 0 }
    for (const p of monthPays) t[effectiveStatus(p)] += p.amount
    return t
  }, [monthPays])
  const debt = useMemo(() => debtors(db), [db])
  const income = useMemo(() => {
    const out: { mes: string; label: string; total: number }[] = []
    const now = new Date()
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      out.push({ mes: k, label: d.toLocaleDateString('es-ES', { month: 'short' }), total: db.payments.filter((p) => p.paid_at?.startsWith(k)).reduce((s, p) => s + p.amount, 0) })
    }
    return out
  }, [db.payments])

  function exportCsv() {
    const rows: (string | number)[][] = [['Atleta', 'Concepto', 'Importe (EUR)', 'Vencimiento', 'Estado', 'Fecha de pago', 'Método']]
    for (const p of [...db.payments].sort((a, b) => a.due_date.localeCompare(b.due_date))) {
      const a = athleteById(db, p.athlete_id)
      rows.push([a ? fullName(a) : '', p.concept, p.amount.toFixed(2).replace('.', ','), p.due_date, effectiveStatus(p), p.paid_at ?? '', PAY_METHOD_LABEL[p.method]])
    }
    const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const u = URL.createObjectURL(blob)
    const el = document.createElement('a')
    el.href = u
    el.download = `cobros-${new Date().toISOString().slice(0, 10)}.csv`
    el.click()
    URL.revokeObjectURL(u)
  }

  const row = (p: Payment) => {
    const a = athleteById(db, p.athlete_id)
    const st = effectiveStatus(p)
    return (
      <li key={p.id} className="bg-surface rounded-lg border border-line p-3 flex flex-wrap items-center gap-3">
        <Link to={`/atletas/${p.athlete_id}?tab=pagos`} className="flex-1 min-w-40 min-h-11">
          <p className="font-semibold">{a ? fullName(a) : 'Atleta eliminado'}</p>
          <p className="text-sm text-ink-2 num">
            {fmtEur(p.amount)} · {st === 'pagado' ? `${PAY_METHOD_LABEL[p.method]}, ${fmtDate(p.paid_at!, { day: 'numeric', month: 'short' })}` : `vence ${fmtDate(p.due_date, { day: 'numeric', month: 'short' })}`}
          </p>
        </Link>
        <PaymentBadge status={st} small />
        {st !== 'pagado' && (
          <div className="flex gap-2 w-full sm:w-auto">
            {a?.phone && (
              <a href={waLink(a.phone, paymentReminder(a, p))} target="_blank" rel="noreferrer" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-md border border-control text-sm font-semibold hover:bg-surface-2">
                <MessageCircle aria-hidden className="size-4" /> Recordar
              </a>
            )}
            <Button className="flex-1 sm:flex-none" onClick={() => markPaid(p)}>
              <Check aria-hidden className="size-4" /> Cobrado
            </Button>
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cobros"
        actions={
          <Button variant="secondary" onClick={exportCsv}>
            <Download aria-hidden className="size-5" /> CSV
          </Button>
        }
      />
      <Segmented label="Vista" hideLabel value={vista} options={[['mes', 'Este mes'], ['morosos', `Morosos (${debt.length})`], ['ingresos', 'Ingresos']]} onChange={(v) => setParams({ vista: v }, { replace: true })} />

      {vista === 'mes' && (
        <>
          <div className="flex items-center gap-1">
            <IconButton label="Mes anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              <ChevronLeft />
            </IconButton>
            <h2 className="flex-1 text-center font-extrabold first-letter:uppercase" aria-live="polite">
              {fmtMonth(month)}
            </h2>
            <IconButton label="Mes siguiente" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              <ChevronRight />
            </IconButton>
          </div>
          <dl className="grid grid-cols-3 gap-2">
            {(
              [
                ['pagado', 'Cobrado'],
                ['pendiente', 'Pendiente'],
                ['vencido', 'Vencido'],
              ] as const
            ).map(([k, l]) => (
              <Card key={k} className="p-3" as="div">
                <dt>
                  <PaymentBadge status={k} small />
                  <span className="sr-only">{l}</span>
                </dt>
                <dd className="num text-xl font-extrabold mt-1.5">{fmtEur(totals[k])}</dd>
              </Card>
            ))}
          </dl>
          {monthPays.length === 0 ? (
            <EmptyState title="Sin cobros este mes">Los cobros aparecen aquí según el plan de cada atleta.</EmptyState>
          ) : (
            <>
              {(['vencido', 'pendiente', 'pagado'] as const).map((st) => {
                const list = monthPays.filter((p) => effectiveStatus(p) === st)
                if (!list.length) return null
                return (
                  <section key={st}>
                    <h3 className="font-extrabold mb-2">
                      {st === 'pagado' ? 'Han pagado' : st === 'pendiente' ? 'Pendientes' : 'Vencidos'} <span className="text-ink-2 font-medium num">({list.length})</span>
                    </h3>
                    <ul className="space-y-2">{list.map(row)}</ul>
                  </section>
                )
              })}
            </>
          )}
        </>
      )}

      {vista === 'morosos' &&
        (debt.length === 0 ? (
          <Card>
            <EmptyState title="Ningún moroso">Todos los pagos vencidos están cobrados.</EmptyState>
          </Card>
        ) : (
          <ul className="space-y-2">
            {debt.map((d) => (
              <li key={d.athlete.id}>
                <Card className={cx('p-4', d.days > 30 && 'border-bad border-2')} as="article">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <Link to={`/atletas/${d.athlete.id}?tab=pagos`} className="font-extrabold text-lg hover:underline">
                        {fullName(d.athlete)}
                      </Link>
                      <p className="text-sm text-ink-2 num">
                        {d.payments.length} {d.payments.length === 1 ? 'pago vencido' : 'pagos vencidos'} · el más antiguo hace <span className="font-semibold text-ink">{d.days} días</span>
                      </p>
                    </div>
                    <p className="num text-xl font-extrabold text-bad">{fmtEur(d.total)}</p>
                  </div>
                  <div className="flex gap-2 mt-3">
                    {d.athlete.phone && (
                      <a href={waLink(d.athlete.phone, paymentReminder(d.athlete, d.payments.sort((a, b) => a.due_date.localeCompare(b.due_date))[0]))} target="_blank" rel="noreferrer" className="flex-1 inline-flex items-center justify-center gap-2 min-h-11 px-3 rounded-md border border-control font-semibold hover:bg-surface-2">
                        <MessageCircle aria-hidden className="size-5" /> Recordar por WhatsApp
                      </a>
                    )}
                    <Button variant="secondary" onClick={async () => { for (const p of d.payments) await markPaid(p) }}>
                      Cobrar todo
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        ))}

      {vista === 'ingresos' && (
        <Card className="p-4">
          <h2 className="font-extrabold">Ingresos cobrados por mes</h2>
          <p className="text-sm text-ink-2 num">Últimos 6 meses · {fmtEur(income.reduce((s, x) => s + x.total, 0))} en total</p>
          <div className="h-64 mt-3 -ml-2" role="img" aria-label={'Ingresos: ' + income.map((x) => `${x.label} ${fmtEur(x.total)}`).join(', ')}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={income} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: c.ink2, fontSize: 12 }} axisLine={{ stroke: c.line }} tickLine={false} />
                <YAxis tick={{ fill: c.ink2, fontSize: 12 }} axisLine={false} tickLine={false} width={48} tickFormatter={(v: number) => `${v} €`} />
                <Tooltip cursor={{ fill: c.grid, opacity: 0.5 }} content={({ active, payload }) => (active && payload?.length ? <div className="rounded-md bg-ink text-bg px-3 py-2 text-sm num font-semibold">{fmtEur(payload[0].value as number)}</div> : null)} />
                <Bar dataKey="total" fill={c.accent} radius={[4, 4, 0, 0]} maxBarSize={36} label={{ position: 'top', fill: c.ink, fontSize: 12, fontWeight: 700, formatter: (v: unknown) => (Number(v) ? `${v} €` : '') }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>Ingresos por mes</caption>
            <tbody>
              {income.map((x) => (
                <tr key={x.mes}>
                  <th>{x.label}</th>
                  <td>{fmtEur(x.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
