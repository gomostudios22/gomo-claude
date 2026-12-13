import { useMemo, useState } from 'react'
import { Check, MessageCircle, Plus, Wallet } from 'lucide-react'
import { remove, save, useDB, useStore } from '../../data/store'
import { Button, Card, EmptyState, PaymentBadge, Segmented, Sheet, TextField, toast } from '../../components/ui'
import { ask } from '../../components/Confirm'
import { PAY_METHOD_LABEL, PLAN_LABEL } from '../../lib/metrics'
import { fmtDate, fmtEur, todayISO, uid, waLink } from '../../lib/format'
import { effectiveStatus } from '../../lib/selectors'
import type { Athlete, PayMethod, Payment, Plan, PlanType } from '../../lib/types'

export const paymentReminder = (a: Athlete, p: Payment) =>
  `Hola ${a.first_name}, te escribo para recordarte el pago pendiente de ${fmtEur(p.amount)} (${p.concept}), con vencimiento el ${fmtDate(p.due_date)}. Puedes pagarlo por Bizum o transferencia. ¡Gracias!`

export async function markPaid(p: Payment, method?: PayMethod) {
  await save('payments', { ...p, status: 'pagado', paid_at: todayISO(), method: method ?? p.method })
  toast.ok(`Cobro de ${fmtEur(p.amount)} registrado`)
}

export default function PlanPayments({ athlete: a }: { athlete: Athlete }) {
  const db = useDB()
  const owner = useStore((s) => s.backend!.userId)
  const plan = db.plans.find((p) => p.athlete_id === a.id && p.active)
  const pays = useMemo(() => db.payments.filter((p) => p.athlete_id === a.id).sort((x, y) => y.due_date.localeCompare(x.due_date)), [db, a.id])
  const [planOpen, setPlanOpen] = useState(false)
  const [payOpen, setPayOpen] = useState<Payment | 'new' | null>(null)
  const [pf, setPf] = useState<Plan | null>(null)
  const [payF, setPayF] = useState<Payment | null>(null)

  function openPlan() {
    setPf(plan ?? { id: uid(), owner_id: owner, athlete_id: a.id, type: 'mensual', amount: 60, billing_day: 1, method: 'bizum', sessions_total: null, active: true, start_date: todayISO() })
    setPlanOpen(true)
  }
  function openPay(p: Payment | 'new') {
    setPayF(p === 'new' ? { id: uid(), owner_id: owner, athlete_id: a.id, plan_id: plan?.id ?? null, concept: plan ? `${PLAN_LABEL[plan.type]} · ${new Date().toLocaleDateString('es-ES', { month: 'long' })}` : 'Sesión', amount: plan?.amount ?? 45, due_date: todayISO(), paid_at: null, method: plan?.method ?? 'bizum', status: 'pendiente' } : p)
    setPayOpen(p)
  }

  const pending = pays.filter((p) => effectiveStatus(p) !== 'pagado')
  const total = pays.filter((p) => p.status === 'pagado').reduce((s, p) => s + p.amount, 0)

  return (
    <div className="space-y-5">
      <Card className="p-4">
        {plan ? (
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-sm text-ink-2 font-semibold">Plan actual</p>
              <p className="text-xl font-extrabold num">
                {PLAN_LABEL[plan.type]} · {fmtEur(plan.amount)}
              </p>
              <p className="text-sm text-ink-2">
                {plan.type === 'sesion' ? 'Se cobra en cada sesión' : `Cobro el día ${plan.billing_day}`} · {PAY_METHOD_LABEL[plan.method]}
                {plan.sessions_total ? ` · ${plan.sessions_total} sesiones` : ''}
              </p>
            </div>
            <Button variant="secondary" onClick={openPlan}>
              Cambiar
            </Button>
          </div>
        ) : (
          <EmptyState icon={<Wallet />} title="Sin plan de cobro" action={<Button onClick={openPlan}>Crear plan</Button>}>
            Define cuánto y cuándo paga {a.first_name}.
          </EmptyState>
        )}
      </Card>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-extrabold">
            Pagos <span className="text-ink-2 font-medium text-sm num">· {fmtEur(total)} cobrados en total</span>
          </h2>
          <Button variant="ghost" onClick={() => openPay('new')}>
            <Plus aria-hidden className="size-5" /> Añadir
          </Button>
        </div>
        {pays.length === 0 ? (
          <p className="text-ink-2">Aún no hay pagos registrados.</p>
        ) : (
          <ul className="space-y-2">
            {pays.map((p) => {
              const st = effectiveStatus(p)
              return (
                <li key={p.id} className="bg-surface rounded-lg border border-line p-3 flex flex-wrap items-center gap-3">
                  <button onClick={() => openPay(p)} className="flex-1 min-w-40 text-left min-h-11">
                    <p className="font-semibold first-letter:uppercase">{p.concept}</p>
                    <p className="text-sm text-ink-2 num">
                      {fmtEur(p.amount)} · {st === 'pagado' ? `Pagado el ${fmtDate(p.paid_at!)} · ${PAY_METHOD_LABEL[p.method]}` : `Vence el ${fmtDate(p.due_date)}`}
                    </p>
                  </button>
                  <PaymentBadge status={st} small />
                  {st !== 'pagado' && (
                    <div className="flex gap-2 w-full sm:w-auto">
                      {a.phone && (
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
            })}
          </ul>
        )}
        {pending.length > 0 && <p className="mt-2 text-sm text-ink-2">Pendiente de cobro: <span className="font-semibold text-ink num">{fmtEur(pending.reduce((s, p) => s + p.amount, 0))}</span></p>}
      </section>

      <Sheet open={planOpen} onClose={() => setPlanOpen(false)} title="Plan de cobro" footer={<Button size="lg" className="w-full" type="submit" form="plan">Guardar plan</Button>}>
        {pf && (
          <form
            id="plan"
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!(pf.amount > 0)) return toast.error('El importe debe ser mayor que 0.')
              await save('plans', pf)
              toast.ok('Plan guardado')
              setPlanOpen(false)
            }}
          >
            <Segmented label="Tipo" value={pf.type} options={Object.entries(PLAN_LABEL) as [PlanType, string][]} onChange={(v) => setPf({ ...pf, type: v, sessions_total: v === 'bono' ? pf.sessions_total ?? 5 : null })} />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Importe (€)" inputMode="decimal" value={String(pf.amount).replace('.', ',')} onChange={(e) => setPf({ ...pf, amount: Number(e.target.value.replace(',', '.')) || 0 })} />
              {pf.type === 'bono' ? (
                <TextField label="Sesiones del bono" inputMode="numeric" value={String(pf.sessions_total ?? '')} onChange={(e) => setPf({ ...pf, sessions_total: Number(e.target.value) || null })} />
              ) : pf.type !== 'sesion' ? (
                <TextField label="Día de cobro" inputMode="numeric" value={String(pf.billing_day)} onChange={(e) => setPf({ ...pf, billing_day: Math.min(28, Math.max(1, Number(e.target.value) || 1)) })} hint="Del 1 al 28" />
              ) : null}
            </div>
            <Segmented label="Método" value={pf.method} options={Object.entries(PAY_METHOD_LABEL) as [PayMethod, string][]} onChange={(v) => setPf({ ...pf, method: v })} />
          </form>
        )}
      </Sheet>

      <Sheet
        open={payOpen !== null}
        onClose={() => setPayOpen(null)}
        title={payOpen === 'new' ? 'Nuevo pago' : 'Editar pago'}
        footer={
          <div className="flex gap-3">
            {payOpen !== 'new' && payF && (
              <Button variant="ghost" className="text-bad" onClick={async () => { if (!(await ask({ title: '¿Eliminar este pago?', confirm: 'Eliminar pago', danger: true }))) return; await remove('payments', payF.id); toast.ok('Pago eliminado'); setPayOpen(null) }}>
                Eliminar
              </Button>
            )}
            <Button size="lg" className="flex-1" type="submit" form="pago">Guardar pago</Button>
          </div>
        }
      >
        {payF && (
          <form
            id="pago"
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault()
              if (!(payF.amount > 0)) return toast.error('El importe debe ser mayor que 0.')
              await save('payments', { ...payF, paid_at: payF.status === 'pagado' ? payF.paid_at ?? todayISO() : null })
              toast.ok('Pago guardado')
              setPayOpen(null)
            }}
          >
            <TextField label="Concepto" value={payF.concept} onChange={(e) => setPayF({ ...payF, concept: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Importe (€)" inputMode="decimal" value={String(payF.amount).replace('.', ',')} onChange={(e) => setPayF({ ...payF, amount: Number(e.target.value.replace(',', '.')) || 0 })} />
              <TextField label="Vencimiento" type="date" value={payF.due_date} onChange={(e) => setPayF({ ...payF, due_date: e.target.value })} />
            </div>
            <Segmented label="Estado" value={payF.status} options={[['pagado', 'Pagado'], ['pendiente', 'Pendiente'], ['vencido', 'Vencido']]} onChange={(v) => setPayF({ ...payF, status: v })} />
            <Segmented label="Método" value={payF.method} options={Object.entries(PAY_METHOD_LABEL) as [PayMethod, string][]} onChange={(v) => setPayF({ ...payF, method: v })} />
          </form>
        )}
      </Sheet>
    </div>
  )
}
