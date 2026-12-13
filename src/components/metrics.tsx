import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cx } from './ui'
import { fmtDateShort, fmtNum, fmtSigned } from '../lib/format'
import { desiredDirection, metricByKey, type MetricGroup } from '../lib/metrics'
import type { Goal } from '../lib/types'

export type Verdict = 'mejor' | 'peor' | 'neutro'

export function verdict(group: MetricGroup, key: string, goal: Goal, diff: number): Verdict {
  const dir = desiredDirection(group, key, goal)
  if (dir === 0 || Math.abs(diff) < 1e-9) return 'neutro'
  return Math.sign(diff) === dir ? 'mejor' : 'peor'
}

/** Cambio entre dos valores: flecha + signo + texto. El color refuerza, no es la única señal. */
export function Delta({ group, mkey, goal, from, to, showPct, size = 'md' }: { group: MetricGroup; mkey: string; goal: Goal; from: number | null; to: number | null; showPct?: boolean; size?: 'sm' | 'md' }) {
  const def = metricByKey(group, mkey)
  if (from == null || to == null || !def) return <span className="text-ink-2 text-sm">Sin dato previo</span>
  const diff = to - from
  const v = verdict(group, mkey, goal, diff)
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus
  const pct = from !== 0 ? (diff / from) * 100 : 0
  return (
    <span className={cx('inline-flex items-center gap-1 font-semibold num', size === 'sm' ? 'text-sm' : 'text-base', v === 'mejor' ? 'text-good' : v === 'peor' ? 'text-bad' : 'text-ink-2')}>
      <Icon aria-hidden className={size === 'sm' ? 'size-4' : 'size-5'} />
      {fmtSigned(diff, def.decimals)} {def.unit}
      {showPct && <span className="font-medium opacity-90">({fmtSigned(pct, 1)} %)</span>}
      <span className="sr-only">{v === 'mejor' ? ', mejora según su objetivo' : v === 'peor' ? ', empeora según su objetivo' : ''}</span>
    </span>
  )
}

export function MetricCard({ group, mkey, goal, value, previous, date, prevDate, onClick, selected }: { group: MetricGroup; mkey: string; goal: Goal; value: number | null; previous: number | null; date?: string; prevDate?: string; onClick?: () => void; selected?: boolean }) {
  const def = metricByKey(group, mkey)!
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      onClick={onClick}
      aria-pressed={onClick ? !!selected : undefined}
      className={cx('relative overflow-hidden text-left rounded-lg p-4 flex flex-col gap-1 min-w-0 lift', selected ? 'dark bg-night text-ink ring-2 ring-accent shadow-2' : 'bg-surface border border-line/70 shadow-1')}
    >
      {selected && <span aria-hidden className="absolute -right-6 -top-6 size-20 rounded-full bg-hero opacity-90 blur-[2px]" />}
      <span className="relative text-sm text-ink-2 font-semibold">{def.label}</span>
      <span className="num leading-none">
        <span className="font-display text-[2.1rem] font-bold tracking-tight">{fmtNum(value, def.decimals)}</span>
        <span className="ml-1 text-sm text-ink-2 font-semibold">{def.unit}</span>
      </span>
      <Delta group={group} mkey={mkey} goal={goal} from={previous} to={value} size="sm" />
      {date && (
        <span className="text-xs text-ink-2">
          {fmtDateShort(date)}
          {prevDate && previous != null ? ` · vs ${fmtDateShort(prevDate)}` : ''}
        </span>
      )}
    </Comp>
  )
}

/** Lee los colores de los tokens para pasárselos a Recharts (que usa atributos SVG). */
export function useThemeColors() {
  const read = () => {
    const cs = getComputedStyle(document.documentElement)
    const v = (n: string) => cs.getPropertyValue(n).trim()
    return { accent2: v('--c-accent-2'), hot: v('--c-hot'), accent: v('--c-accent'), ink: v('--c-ink'), ink2: v('--c-ink-2'), grid: v('--c-chart-grid'), surface: v('--c-surface'), line: v('--c-line') }
  }
  const [c, setC] = useState(read)
  useEffect(() => {
    const mo = new MutationObserver(() => setC(read()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])
  return c
}
