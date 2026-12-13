import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Ruler } from 'lucide-react'
import { useDB } from '../../data/store'
import { Card, EmptyState, Skeleton } from '../../components/ui'
import { MetricCard } from '../../components/metrics'
import { ALL_METRICS, headlineMetrics, METHOD_LABEL, type MetricGroup } from '../../lib/metrics'
import { formulaById } from '../../lib/formulas'
import { fmtDate, relativeDays } from '../../lib/format'
import { measurementsOf, valueOf } from '../../lib/selectors'
import type { Athlete } from '../../lib/types'

const EvolutionChart = lazy(() => import('../../components/EvolutionChart'))
const GROUP_LABEL: Record<MetricGroup, string> = { composition: 'Composición', girths: 'Perímetros', skinfolds: 'Pliegues' }

export default function Summary({ athlete: a }: { athlete: Athlete }) {
  const db = useDB()
  const ms = useMemo(() => measurementsOf(db, a.id), [db, a.id])
  const heads = headlineMetrics(a.goal)
  const [sel, setSel] = useState<{ group: MetricGroup; key: string }>(heads[1])
  const last = ms.at(-1)
  const prev = ms.at(-2)

  if (!last)
    return (
      <EmptyState icon={<Ruler />} title="Sin mediciones todavía" action={<Link to={`/atletas/${a.id}/medir`} className="font-semibold text-accent-ink">Registrar la primera medición</Link>}>
        Cuando registres una medición verás aquí sus datos clave y la evolución.
      </EmptyState>
    )

  // Solo métricas con al menos un dato
  const available = ALL_METRICS.filter((d) => ms.some((m) => valueOf(m, d.group, d.key) != null))

  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-2">
        Última medición: <span className="font-semibold text-ink">{fmtDate(last.measured_at)}</span> ({relativeDays(last.measured_at)}) · {METHOD_LABEL[last.method]}
        {last.formula !== 'manual' && ` · ${formulaById(last.formula)?.short}`}
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {heads.map((h) => (
          <MetricCard
            key={h.key}
            group={h.group}
            mkey={h.key}
            goal={a.goal}
            value={valueOf(last, h.group, h.key)}
            previous={valueOf(prev, h.group, h.key)}
            date={last.measured_at}
            prevDate={prev?.measured_at}
            selected={sel.key === h.key && sel.group === h.group}
            onClick={() => setSel(h)}
          />
        ))}
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-3 mb-2">
          <h2 className="text-xl font-bold">Evolución</h2>
          <label className="sr-only" htmlFor="metrica">Métrica</label>
          <select id="metrica" value={`${sel.group}:${sel.key}`} onChange={(e) => { const [g, k] = e.target.value.split(':'); setSel({ group: g as MetricGroup, key: k }) }} className="min-h-11 rounded-full border border-control bg-surface px-4 font-semibold max-w-[60%]">
            {(['composition', 'girths', 'skinfolds'] as const).map((g) => (
              <optgroup key={g} label={GROUP_LABEL[g]}>
                {available.filter((d) => d.group === g).map((d) => (
                  <option key={d.key} value={`${g}:${d.key}`}>{d.label} ({d.unit})</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <Suspense fallback={<Skeleton className="h-56" />}>
          <EvolutionChart measurements={ms} group={sel.group} mkey={sel.key} />
        </Suspense>
      </Card>

      <Card className="p-5">
        <h2 className="text-xl font-bold mb-2">Datos personales</h2>
        <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          {[
            ['Fecha de nacimiento', fmtDate(a.birth_date)],
            ['Teléfono', a.phone || '—'],
            ['Email', a.email || '—'],
            ['Consentimiento RGPD', a.consent_at ? `Firmado el ${fmtDate(a.consent_at)}` : 'Pendiente'],
            ['Notas privadas', a.private_notes || '—'],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-ink-2">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  )
}
