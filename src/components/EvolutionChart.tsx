import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceDot } from 'recharts'
import { Table2, LineChart as LineIcon } from 'lucide-react'
import { metricByKey, type MetricGroup } from '../lib/metrics'
import { fmtDate, fmtDateShort, fmtNum, fmtSigned } from '../lib/format'
import { valueOf } from '../lib/selectors'
import type { Measurement } from '../lib/types'
import { useThemeColors } from './metrics'
import { IconButton } from './ui'

interface Props {
  measurements: Measurement[]
  group: MetricGroup
  mkey: string
  height?: number
}

export default function EvolutionChart({ measurements, group, mkey, height = 220 }: Props) {
  const def = metricByKey(group, mkey)!
  const c = useThemeColors()
  const [asTable, setAsTable] = useState(false)
  const data = measurements
    .map((m) => ({ date: m.measured_at, v: valueOf(m, group, mkey) }))
    .filter((d): d is { date: string; v: number } => d.v != null)

  if (data.length < 2)
    return <p className="text-ink-2 text-sm py-8 text-center">Hacen falta al menos dos mediciones con {def.label.toLowerCase()} para ver la evolución.</p>

  const vals = data.map((d) => d.v)
  const pad = Math.max((Math.max(...vals) - Math.min(...vals)) * 0.25, def.decimals ? 0.5 : 1)
  const last = data.at(-1)!
  const first = data[0]

  return (
    <figure className="m-0">
      <div className="flex items-start justify-between gap-2">
        <figcaption className="text-sm text-ink-2">
          <span className="font-semibold text-ink">{def.label}</span> ({def.unit}) · {fmtDateShort(first.date)} a {fmtDateShort(last.date)} ·{' '}
          <span className="num">{fmtSigned(last.v - first.v, def.decimals)} {def.unit} en total</span>
        </figcaption>
        <IconButton label={asTable ? 'Ver como gráfica' : 'Ver como tabla'} onClick={() => setAsTable((t) => !t)} className="-mt-2 -mr-2">
          {asTable ? <LineIcon className="size-5" /> : <Table2 className="size-5" />}
        </IconButton>
      </div>
      {asTable ? (
        <table className="w-full text-sm num mt-2">
          <thead>
            <tr className="text-left text-ink-2">
              <th className="font-semibold py-2">Fecha</th>
              <th className="font-semibold py-2 text-right">{def.label} ({def.unit})</th>
              <th className="font-semibold py-2 text-right">Cambio</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={d.date} className="border-t border-line">
                <td className="py-2">{fmtDate(d.date)}</td>
                <td className="py-2 text-right font-semibold">{fmtNum(d.v, def.decimals)}</td>
                <td className="py-2 text-right text-ink-2">{i ? fmtSigned(d.v - data[i - 1].v, def.decimals) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div style={{ height }} className="mt-2 -ml-2" role="img" aria-label={`Evolución de ${def.label}: de ${fmtNum(first.v, def.decimals)} a ${fmtNum(last.v, def.decimals)} ${def.unit}`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 16, right: 40, bottom: 4, left: 0 }}>
              <defs>
                <linearGradient id="evo-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={c.accent2} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={c.accent} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="evo-stroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={c.accent} />
                  <stop offset="100%" stopColor={c.accent2} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={c.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDateShort} tick={{ fill: c.ink2, fontSize: 12 }} axisLine={{ stroke: c.line }} tickLine={false} minTickGap={24} />
              <YAxis allowDecimals={false} domain={[Math.floor(Math.min(...vals) - pad), Math.ceil(Math.max(...vals) + pad)]} tick={{ fill: c.ink2, fontSize: 12 }} axisLine={false} tickLine={false} width={40} tickFormatter={(v: number) => fmtNum(v, Number.isInteger(v) ? 0 : 1)} />
              <Tooltip
                cursor={{ stroke: c.ink2, strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const p = payload[0].payload as { date: string; v: number }
                  const i = data.findIndex((d) => d.date === p.date)
                  return (
                    <div className="rounded-lg bg-ink text-bg px-3 py-2 text-sm shadow-2 num">
                      <div className="font-semibold">{fmtDate(p.date)}</div>
                      <div>
                        {fmtNum(p.v, def.decimals)} {def.unit}
                        {i > 0 && <span className="opacity-80"> ({fmtSigned(p.v - data[i - 1].v, def.decimals)})</span>}
                      </div>
                    </div>
                  )
                }}
              />
              <Area type="monotone" dataKey="v" stroke="url(#evo-stroke)" strokeWidth={3} fill="url(#evo-fill)" dot={{ r: 4, fill: c.accent2, stroke: c.surface, strokeWidth: 2 }} activeDot={{ r: 6, stroke: c.surface, strokeWidth: 2 }} isAnimationActive={!matchMedia('(prefers-reduced-motion: reduce)').matches} />
              <ReferenceDot x={last.date} y={last.v} r={0} label={{ value: fmtNum(last.v, def.decimals), position: 'right', fill: c.ink, fontSize: 14, fontWeight: 700, fontFamily: 'Bricolage Grotesque Variable' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  )
}
