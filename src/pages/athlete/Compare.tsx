import { useMemo, useState } from 'react'
import { Download, FileText, GitCompare, Image as ImageIcon } from 'lucide-react'
import { fileUrl, useDB, useStore } from '../../data/store'
import { Button, Card, EmptyState, Segmented, Select, cx, toast } from '../../components/ui'
import { Delta } from '../../components/metrics'
import { IS_ARTIFACT } from '../../lib/platform'
import PhotoCompare from '../../components/PhotoCompare'
import { ALL_METRICS, VIEW_LABEL, headlineMetrics, type MetricGroup } from '../../lib/metrics'
import { formulaById } from '../../lib/formulas'
import { fmtDate, fmtNum, fmtSigned } from '../../lib/format'
import { measurementsOf, valueOf } from '../../lib/selectors'
import type { Athlete, PhotoView } from '../../lib/types'

const GROUPS: [MetricGroup, string][] = [
  ['composition', 'Composición'],
  ['girths', 'Perímetros'],
  ['skinfolds', 'Pliegues'],
]

export default function Compare({ athlete: a }: { athlete: Athlete }) {
  const db = useDB()
  const profile = useStore((s) => s.profile)
  const ms = useMemo(() => measurementsOf(db, a.id), [db, a.id])
  const [aId, setAId] = useState(ms[0]?.id)
  const [bId, setBId] = useState(ms.at(-1)?.id)
  const [group, setGroup] = useState<MetricGroup>('composition')
  const [view, setView] = useState<PhotoView>('frontal')
  const [blur, setBlur] = useState(true)
  const [showName, setShowName] = useState(false)
  const [busy, setBusy] = useState<'img' | 'pdf' | null>(null)

  const sessions = useMemo(() => [...new Set(db.photos.filter((p) => p.athlete_id === a.id).map((p) => p.taken_at))].sort(), [db, a.id])
  const A = ms.find((m) => m.id === aId) ?? ms[0]
  const B = ms.find((m) => m.id === bId) ?? ms.at(-1)

  // Sesión de fotos más cercana a cada medición
  const nearest = (date: string) => sessions.reduce<string | undefined>((best, s) => (!best || Math.abs(+new Date(s) - +new Date(date)) < Math.abs(+new Date(best) - +new Date(date)) ? s : best), undefined)
  const [pa, setPa] = useState<string | undefined>()
  const [pb, setPb] = useState<string | undefined>()
  const photoA = pa ?? (A ? nearest(A.measured_at) : undefined)
  const photoB = pb ?? (B ? nearest(B.measured_at) : undefined)
  const photoPath = (date?: string) => db.photos.find((p) => p.athlete_id === a.id && p.taken_at === date && p.view === view)?.path

  if (ms.length < 2 || !A || !B)
    return (
      <EmptyState icon={<GitCompare />} title="Hacen falta dos mediciones">
        Cuando {a.first_name} tenga al menos dos mediciones podrás compararlas aquí.
      </EmptyState>
    )

  const opts = ms.map((m) => [m.id, fmtDate(m.measured_at)] as [string, string])
  const rows = ALL_METRICS.filter((d) => d.group === group && (valueOf(A, group, d.key) != null || valueOf(B, group, d.key) != null))
  const weeks = Math.round((+new Date(B.measured_at) - +new Date(A.measured_at)) / (7 * 86400000))
  const pathA = photoPath(photoA)
  const pathB = photoPath(photoB)

  async function exportImg() {
    setBusy('img')
    try {
      const { shareImage, saveFile } = await import('../../lib/export')
      const blob = await shareImage({
        athlete: a,
        a: A!,
        b: B!,
        photoA: pathA ? await fileUrl(pathA) : undefined,
        photoB: pathB ? await fileUrl(pathB) : undefined,
        blurFace: blur,
        showName,
        profile,
        metrics: headlineMetrics(a.goal).slice(0, 3),
      })
      const file = new File([blob], `antes-despues-${a.first_name.toLowerCase()}.jpg`, { type: 'image/jpeg' })
      if (!IS_ARTIFACT && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => saveFile(blob, file.name))
        toast.ok('Imagen exportada')
      } else {
        const r = await saveFile(blob, file.name)
        if (r.ok) toast.ok('Imagen guardada')
        else toast.error(r.reason!)
      }
    } catch (e) {
      toast.error('No se pudo crear la imagen: ' + (e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  async function exportPdf() {
    setBusy('pdf')
    try {
      const { reportPdf, saveFile } = await import('../../lib/export')
      const blob = await reportPdf({
        athlete: a,
        a: A!,
        b: B!,
        profile,
        logoUrl: profile?.logo_path ? await fileUrl(profile.logo_path).catch(() => null) : null,
        photos: pathA && pathB ? { before: await fileUrl(pathA), after: await fileUrl(pathB) } : undefined,
      })
      const r = await saveFile(blob, `informe-${a.first_name.toLowerCase()}-${B!.measured_at}.pdf`)
      if (r.ok) toast.ok('Informe PDF guardado')
      else toast.error(r.reason!)
    } catch (e) {
      toast.error('No se pudo crear el PDF: ' + (e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Select label="Antes" value={A.id} onChange={(e) => setAId(e.target.value)} options={opts} />
        <Select label="Después" value={B.id} onChange={(e) => setBId(e.target.value)} options={opts} />
      </div>
      <p className="text-sm text-ink-2">
        {weeks >= 0 ? `${weeks} semanas entre ambas.` : 'La medición “antes” es posterior a “después”.'} Colores según el objetivo: <span className="text-good font-semibold">verde mejora</span>, <span className="text-bad font-semibold">rojo empeora</span>, gris neutro.
      </p>

      <Card className="p-4">
        <Segmented label="Grupo de métricas" hideLabel value={group} options={GROUPS} onChange={setGroup} />
        {rows.length === 0 ? (
          <p className="text-ink-2 py-6 text-center">Ninguna de las dos mediciones tiene {GROUPS.find((g) => g[0] === group)![1].toLowerCase()}.</p>
        ) : (
          <table className="w-full mt-3 text-sm num">
            <caption className="sr-only">Comparativa de {GROUPS.find((g) => g[0] === group)![1]}</caption>
            <thead>
              <tr className="text-ink-2 text-left">
                <th scope="col" className="font-semibold py-2">Métrica</th>
                <th scope="col" className="font-semibold py-2 text-right hidden sm:table-cell">{fmtDate(A.measured_at, { day: 'numeric', month: 'short' })}</th>
                <th scope="col" className="font-semibold py-2 text-right">{fmtDate(B.measured_at, { day: 'numeric', month: 'short' })}</th>
                <th scope="col" className="font-semibold py-2 text-right">Cambio</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const va = valueOf(A, group, d.key)
                const vb = valueOf(B, group, d.key)
                return (
                  <tr key={d.key} className="border-t border-line">
                    <th scope="row" className="py-2.5 text-left font-medium">
                      {d.label} <span className="text-ink-2 text-xs">{d.unit}</span>
                    </th>
                    <td className="py-2.5 text-right text-ink-2 hidden sm:table-cell">{fmtNum(va, d.decimals)}</td>
                    <td className="py-2.5 text-right font-extrabold">{fmtNum(vb, d.decimals)}</td>
                    <td className="py-2.5 text-right">
                      <div className="flex flex-col items-end">
                        <Delta group={group} mkey={d.key} goal={a.goal} from={va} to={vb} size="sm" />
                        {va != null && vb != null && va !== 0 && <span className="text-xs text-ink-2">{fmtSigned(((vb - va) / va) * 100, 1)} % rel.</span>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
        <p className="mt-3 text-xs text-ink-2">
          {(() => {
            const n = (f: typeof A.formula) => (f === 'manual' ? 'introducido a mano' : formulaById(f)?.name)
            return A.formula === B.formula ? `% de grasa: ${n(A.formula)} en ambas mediciones.` : `% de grasa: ${n(A.formula)} (${fmtDate(A.measured_at)}) y ${n(B.formula)} (${fmtDate(B.measured_at)}). Fórmulas distintas: compara con cautela.`
          })()}{' '}
          La segunda cifra del cambio es relativa al valor inicial.
        </p>
      </Card>

      <Card className="p-4 space-y-4">
        <h2 className="font-extrabold">Fotos</h2>
        {sessions.length < 2 ? (
          <p className="text-ink-2">Hacen falta dos sesiones de fotos para compararlas. Hazlas desde la pestaña Fotos.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Select label="Fotos de antes" value={photoA} onChange={(e) => setPa(e.target.value)} options={sessions.map((s) => [s, fmtDate(s)])} />
              <Select label="Fotos de después" value={photoB} onChange={(e) => setPb(e.target.value)} options={sessions.map((s) => [s, fmtDate(s)])} />
            </div>
            <Segmented label="Vista" hideLabel value={view} options={Object.entries(VIEW_LABEL) as [PhotoView, string][]} onChange={setView} />
            {pathA && pathB ? <PhotoCompare before={pathA} after={pathB} beforeDate={photoA!} afterDate={photoB!} blurFace={blur} /> : <p className="text-ink-2">Falta la foto {VIEW_LABEL[view].toLowerCase()} en alguna de las dos fechas.</p>}
          </>
        )}
      </Card>

      <Card className="p-4 space-y-3">
        <h2 className="font-extrabold">Exportar</h2>
        <div className="flex flex-col gap-1">
          {(
            [
              [blur, setBlur, 'Difuminar la cara en la imagen'],
              [showName, setShowName, 'Mostrar el nombre del atleta'],
            ] as const
          ).map(([v, set, l]) => (
            <label key={l} className="flex items-center gap-3 min-h-11 cursor-pointer">
              <input type="checkbox" className="size-5 accent-[var(--c-accent)]" checked={v} onChange={(e) => set(e.target.checked)} />
              {l}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={exportImg} disabled={!!busy} className={cx(busy === 'img' && 'opacity-70')}>
            <ImageIcon aria-hidden className="size-5" /> {busy === 'img' ? 'Creando imagen…' : 'Imagen para redes'}
          </Button>
          <Button variant="secondary" onClick={exportPdf} disabled={!!busy}>
            <FileText aria-hidden className="size-5" /> {busy === 'pdf' ? 'Creando PDF…' : 'Informe PDF'}
          </Button>
        </div>
        <p className="text-xs text-ink-2 flex items-center gap-1">
          <Download aria-hidden className="size-3.5" /> Antes de publicar fotos, asegúrate de que el atleta lo ha autorizado.
        </p>
      </Card>
    </div>
  )
}
