import { useMemo } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Ruler } from 'lucide-react'
import { useDB } from '../../data/store'
import { EmptyState } from '../../components/ui'
import { Delta } from '../../components/metrics'
import { METHOD_LABEL } from '../../lib/metrics'
import { formulaById } from '../../lib/formulas'
import { fmtDate, fmtNum } from '../../lib/format'
import { measurementsOf, valueOf } from '../../lib/selectors'
import type { Athlete } from '../../lib/types'

export default function Measurements({ athlete: a }: { athlete: Athlete }) {
  const db = useDB()
  const ms = useMemo(() => measurementsOf(db, a.id), [db, a.id])
  if (!ms.length)
    return (
      <EmptyState icon={<Ruler />} title="Sin mediciones" action={<Link to={`/atletas/${a.id}/medir`} className="font-semibold text-accent-ink">Registrar la primera</Link>}>
        El historial aparecerá aquí ordenado por fecha.
      </EmptyState>
    )
  return (
    <ol className="space-y-2">
      {[...ms].reverse().map((m, i, arr) => {
        const prev = arr[i + 1]
        return (
          <li key={m.id}>
            <Link to={`/atletas/${a.id}/mediciones/${m.id}`} className="block bg-surface rounded-lg border border-line p-4 hover:bg-surface-2">
              <div className="flex items-center gap-2">
                <p className="font-extrabold flex-1">{fmtDate(m.measured_at)}</p>
                <span className="text-sm text-ink-2">
                  {METHOD_LABEL[m.method]}
                  {m.formula !== 'manual' && ` · ${formulaById(m.formula)?.short}`}
                </span>
                <ChevronRight aria-hidden className="size-5 text-ink-2" />
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2">
                {([['weight', 'Peso', 'kg'], ['fat_pct', 'Grasa', '%'], ['muscle_mass', 'Músculo', 'kg']] as const).map(([k, l, u]) => (
                  <div key={k}>
                    <dt className="text-xs text-ink-2">{l}</dt>
                    <dd className="num">
                      <span className="font-extrabold text-lg">{fmtNum(valueOf(m, 'composition', k))}</span> <span className="text-xs text-ink-2">{u}</span>
                    </dd>
                    {prev && <dd><Delta group="composition" mkey={k} goal={a.goal} from={valueOf(prev, 'composition', k)} to={valueOf(m, 'composition', k)} size="sm" /></dd>}
                  </div>
                ))}
              </dl>
              {m.notes && <p className="mt-2 text-sm text-ink-2">{m.notes}</p>}
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
