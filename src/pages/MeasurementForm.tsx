import { ls } from '../lib/platform'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, Calculator, Copy, Trash2 } from 'lucide-react'
import { remove, save, useDB, useStore } from '../data/store'
import { Button, Card, EmptyState, IconButton, NumberField, Segmented, TextArea, TextField, cx, toast } from '../components/ui'
import { ask } from '../components/Confirm'
import { Delta } from '../components/metrics'
import { COMPOSITION, GIRTHS, METHOD_LABEL, SKINFOLDS, type MetricDef, type MetricGroup } from '../lib/metrics'
import { FORMULAS, ageAt, bodyFat, crossValidate, formulaById, validate, withDerived } from '../lib/formulas'
import { fmtDate, fmtNum, fullName, todayISO, uid } from '../lib/format'
import { measurementsOf, valueOf } from '../lib/selectors'
import type { Formula, Measurement, Method } from '../lib/types'

type Step = 'datos' | 'pliegues' | 'composicion' | 'perimetros' | 'revisar'
const STEP_LABEL: Record<Step, string> = { datos: 'Fecha y método', pliegues: 'Pliegues', composicion: 'Composición', perimetros: 'Perímetros', revisar: 'Revisar' }

export default function MeasurementForm() {
  const { id, mid } = useParams()
  const db = useDB()
  const owner = useStore((s) => s.backend!.userId)
  const nav = useNavigate()
  const athlete = db.athletes.find((a) => a.id === id)
  const history = useMemo(() => (id ? measurementsOf(db, id) : []), [db, id])
  const existing = mid ? history.find((m) => m.id === mid) : undefined
  const draftKey = `pliegue:borrador:${mid ?? id}`

  const blank = (): Measurement => {
    const last = history.at(-1)
    return {
      id: uid(),
      owner_id: owner,
      athlete_id: id!,
      measured_at: todayISO(),
      method: last?.method ?? 'plicometro',
      formula: last?.formula ?? 'yuhasz',
      composition: { height: last?.composition.height ?? null },
      girths: {},
      skinfolds: {},
      notes: '',
      created_at: new Date().toISOString(),
    }
  }

  const [m, setM] = useState<Measurement>(() => {
    const raw = ls.getItem(draftKey)
    if (raw) {
      try {
        return JSON.parse(raw) as Measurement
      } catch {
        /* borrador corrupto: se ignora */
      }
    }
    return existing ?? blank()
  })
  const [restored] = useState(() => !!ls.getItem(draftKey))
  const [step, setStep] = useState<Step>('datos')
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  // Autoguardado del borrador en cada cambio
  useEffect(() => {
    const dirty = JSON.stringify(m) !== JSON.stringify(existing ?? null)
    if (dirty) ls.setItem(draftKey, JSON.stringify(m))
  }, [m, draftKey, existing])

  useEffect(() => {
    if (restored) toast.ok('Borrador recuperado: sigues donde lo dejaste')
  }, [restored])

  // La medición anterior a la fecha que se está registrando
  const prev = useMemo(() => [...history].filter((h) => h.id !== m.id && h.measured_at <= m.measured_at).at(-1) ?? history.filter((h) => h.id !== m.id).at(-1), [history, m.id, m.measured_at])

  if (!athlete) return <EmptyState title="No encontramos este atleta">Puede que se haya eliminado.</EmptyState>

  const age = ageAt(athlete.birth_date, m.measured_at)
  const usesSkinfolds = m.method === 'plicometro' || m.method === 'otro'
  const steps: Step[] = usesSkinfolds ? ['datos', 'pliegues', 'composicion', 'perimetros', 'revisar'] : ['datos', 'composicion', 'perimetros', 'revisar']
  const idx = steps.indexOf(step)
  const fat = usesSkinfolds && m.formula !== 'manual' ? bodyFat(m.formula, m.skinfolds, athlete.sex, age) : null
  const composition = withDerived({ ...m.composition, ...(fat?.fat_pct != null ? { fat_pct: fat.fat_pct } : {}) })
  const final: Measurement = { ...m, composition, formula: usesSkinfolds ? m.formula : 'manual', skinfolds: usesSkinfolds ? m.skinfolds : {} }

  const setVal = (group: MetricGroup, key: string, v: number | null) => setM((x) => ({ ...x, [group]: { ...x[group], [key]: v } }))

  const errorsIn = (group: MetricGroup, defs: MetricDef[]) =>
    defs.map((d) => validate(group, d.key, (final[group] as Record<string, number | null>)[d.key])).filter(Boolean) as string[]
  const stepErrors: Record<Step, string[]> = {
    datos: m.measured_at > todayISO() ? ['La fecha no puede ser futura.'] : !m.measured_at ? ['Indica la fecha.'] : [],
    pliegues: errorsIn('skinfolds', SKINFOLDS),
    composicion: [...errorsIn('composition', COMPOSITION), ...crossValidate(final).filter((e) => e.includes('masa'))],
    perimetros: [...errorsIn('girths', GIRTHS), ...crossValidate(final).filter((e) => e.includes('brazo'))],
    revisar: [],
  }
  const allErrors = steps.flatMap((s) => stepErrors[s])
  const hasAnyValue = [m.composition, m.girths, m.skinfolds].some((g) => Object.entries(g).some(([k, v]) => v != null && k !== 'height'))

  function go(to: Step) {
    setStep(to)
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 })
      formRef.current?.querySelector<HTMLElement>('[data-step-start] input, [data-step-start] button')?.focus()
    })
  }
  function next() {
    if (stepErrors[step].length) {
      toast.error(stepErrors[step][0])
      formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    go(steps[idx + 1])
  }

  function copyLast() {
    const last = history.filter((h) => h.id !== m.id).at(-1)
    if (!last) return
    setM((x) => ({ ...x, method: last.method, formula: last.formula, composition: { ...last.composition }, girths: { ...last.girths }, skinfolds: { ...last.skinfolds } }))
    toast.ok(`Copiada la medición del ${fmtDate(last.measured_at)}. Cambia solo lo que varíe.`)
  }

  function discardDraft() {
    ls.removeItem(draftKey)
    setM(existing ?? blank())
    toast.ok('Borrador descartado')
  }

  async function submit() {
    if (allErrors.length) return toast.error(allErrors[0])
    if (!hasAnyValue) return toast.error('Introduce al menos un valor antes de guardar.')
    setBusy(true)
    try {
      await save('measurements', final)
      ls.removeItem(draftKey)
      toast.ok('Medición guardada')
      nav(`/atletas/${athlete!.id}?tab=comparativas`, { replace: true })
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function del() {
    if (!existing || !(await ask({ title: '¿Eliminar esta medición?', body: 'No se puede deshacer.', confirm: 'Eliminar medición', danger: true }))) return
    await remove('measurements', existing.id)
    ls.removeItem(draftKey)
    toast.ok('Medición eliminada')
    nav(`/atletas/${athlete!.id}?tab=mediciones`, { replace: true })
  }

  // Intro pasa al siguiente campo; en el último, al siguiente paso
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || e.target.type === 'checkbox') return
    e.preventDefault()
    const inputs = [...(formRef.current?.querySelectorAll<HTMLInputElement>('input[inputmode="decimal"]:not([disabled])') ?? [])]
    const i = inputs.indexOf(e.target)
    if (i >= 0 && i < inputs.length - 1) inputs[i + 1].focus()
    else if (step !== 'revisar') next()
  }

  const fieldGrid = (group: MetricGroup, defs: MetricDef[], highlight: string[] = []) => {
    const ordered = highlight.length ? [...defs.filter((d) => highlight.includes(d.key)), ...defs.filter((d) => !highlight.includes(d.key))] : defs
    return (
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        {ordered
          .filter((d) => !d.derived)
          .map((d, i) => {
            const auto = group === 'composition' && d.key === 'fat_pct' && fat
            return (
              <div key={d.key} className={cx(highlight.length > 0 && i === highlight.length && 'col-span-2 border-t border-line pt-4')}>
                {highlight.length > 0 && i === highlight.length && <p className="text-sm text-ink-2 mb-3">Opcionales (no entran en la fórmula):</p>}
                {auto ? (
                  <div>
                    <p className="text-sm font-semibold mb-1.5">{d.label}</p>
                    <div className="rounded-md bg-surface-2 min-h-14 px-3 flex items-baseline pt-3 num">
                      <span className="text-2xl font-extrabold">{fmtNum(fat.fat_pct, 1)}</span>
                      <span className="ml-2 text-sm text-ink-2 font-semibold">%</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-2">{fat.fat_pct != null ? `Calculado con ${formulaById(m.formula)!.short}` : 'Faltan pliegues'}</p>
                  </div>
                ) : (
                  <NumberField
                    label={d.label + (highlight.includes(d.key) ? '' : '')}
                    unit={d.unit}
                    decimals={d.decimals}
                    value={(m[group] as Record<string, number | null>)[d.key]}
                    previous={valueOf(prev, group, d.key)}
                    onChange={(v) => setVal(group, d.key, v)}
                    error={validate(group, d.key, (m[group] as Record<string, number | null>)[d.key])}
                    hint={d.hint}
                  />
                )}
              </div>
            )
          })}
      </div>
    )
  }

  const formula = formulaById(m.formula)
  const sites = formula?.sites(athlete.sex) ?? []

  return (
    <form ref={formRef} onSubmit={(e) => e.preventDefault()} onKeyDown={onKeyDown} noValidate className="max-w-2xl">
      <header className="pt-3 pb-2 flex items-center gap-2">
        <IconButton label="Salir (el borrador se guarda)" type="button" onClick={() => nav(`/atletas/${athlete.id}`)}>
          <ArrowLeft />
        </IconButton>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-extrabold truncate">{existing ? 'Editar medición' : 'Nueva medición'}</h1>
          <p className="text-sm text-ink-2 truncate">
            {fullName(athlete)} · {age} años · {athlete.sex === 'mujer' ? 'Mujer' : 'Hombre'}
          </p>
        </div>
        {existing && (
          <IconButton label="Eliminar medición" type="button" onClick={del} className="text-bad">
            <Trash2 />
          </IconButton>
        )}
      </header>

      {/* Progreso por pasos */}
      <nav aria-label="Pasos de la medición" className="mb-4">
        <ol className="flex gap-1">
          {steps.map((s, i) => (
            <li key={s} className="flex-1">
              <button type="button" onClick={() => (i <= idx || !stepErrors[step].length ? go(s) : next())} aria-current={s === step ? 'step' : undefined} className="w-full min-h-11 flex flex-col justify-end gap-1.5 text-left">
                <span className={cx('text-xs font-semibold truncate', s === step ? 'text-ink' : 'text-ink-2')}>
                  <span className="sr-only">Paso {i + 1}: </span>
                  {STEP_LABEL[s]}
                </span>
                <span className={cx('h-1.5 rounded-full transition-colors', i < idx ? 'bg-ink' : i === idx ? 'bg-accent' : 'bg-surface-2')} />
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div key={step} className="anim-fade" data-step-start>
        {step === 'datos' && (
          <div className="space-y-5">
            {history.filter((h) => h.id !== m.id).length > 0 && !existing && (
              <Button type="button" variant="secondary" size="lg" className="w-full" onClick={copyLast}>
                <Copy aria-hidden className="size-5" /> Copiar la última medición como base
              </Button>
            )}
            {restored && (
              <p className="text-sm text-ink-2">
                Has recuperado un borrador.{' '}
                <button type="button" className="underline font-semibold text-accent-ink min-h-11" onClick={discardDraft}>
                  Empezar de cero
                </button>
              </p>
            )}
            <TextField label="Fecha de la medición" type="date" max={todayISO()} value={m.measured_at} onChange={(e) => setM({ ...m, measured_at: e.target.value })} error={stepErrors.datos[0]} />
            <Segmented label="Método" value={m.method} options={Object.entries(METHOD_LABEL) as [Method, string][]} onChange={(v) => setM({ ...m, method: v })} />
            {usesSkinfolds && (
              <fieldset>
                <legend className="text-sm font-semibold mb-1.5">Fórmula de % de grasa</legend>
                <div className="grid gap-2">
                  {[...FORMULAS.map((f) => [f.id, f.name, f.sites(athlete.sex).length + ' pliegues'] as const), ['manual', 'Introducir el % a mano', 'Sin fórmula'] as const].map(([v, l, d]) => (
                    <label key={v} className={cx('flex items-center gap-3 min-h-12 px-4 rounded-md border cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent', m.formula === v ? 'border-ink bg-surface ring-2 ring-ink' : 'border-control bg-surface')}>
                      <input type="radio" name="formula" className="size-6 accent-[var(--c-ink)]" checked={m.formula === v} onChange={() => setM({ ...m, formula: v as Formula })} />
                      <span className="flex-1 font-semibold">{l}</span>
                      <span className="text-sm text-ink-2">{d}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        )}

        {step === 'pliegues' && (
          <div className="space-y-4">
            {formula ? (
              <Card className="p-4 flex items-center gap-4" as="div">
                <Calculator aria-hidden className="size-6 text-accent-ink shrink-0" />
                <div className="flex-1 min-w-0" aria-live="polite">
                  <p className="text-sm text-ink-2">{formula.name}</p>
                  {fat?.fat_pct != null ? (
                    <p className="num">
                      <span className="text-2xl font-extrabold">{fmtNum(fat.fat_pct, 1)} %</span> <span className="text-ink-2">de grasa · Σ {fmtNum(fat.sum, 1)} mm</span>
                    </p>
                  ) : (
                    <p className="font-semibold">Faltan {fat?.missing.length} de {sites.length} pliegues</p>
                  )}
                </div>
              </Card>
            ) : (
              <p className="text-ink-2">Has elegido introducir el % de grasa a mano. Los pliegues quedan registrados igualmente.</p>
            )}
            {fieldGrid('skinfolds', SKINFOLDS, sites)}
          </div>
        )}

        {step === 'composicion' && (
          <div className="space-y-4">
            {fieldGrid('composition', COMPOSITION)}
            <Card className="p-4" as="div">
              <p className="text-sm font-semibold text-ink-2 mb-2">Calculado automáticamente</p>
              <dl className="grid grid-cols-3 gap-2 num">
                {(['bmi', 'fat_mass', 'lean_mass'] as const).map((k) => {
                  const d = COMPOSITION.find((x) => x.key === k)!
                  return (
                    <div key={k}>
                      <dt className="text-xs text-ink-2">{d.label}</dt>
                      <dd className="font-extrabold text-lg">
                        {fmtNum(composition[k], 1)} <span className="text-xs text-ink-2 font-semibold">{d.unit}</span>
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </Card>
          </div>
        )}

        {step === 'perimetros' && fieldGrid('girths', GIRTHS)}

        {step === 'revisar' && (
          <div className="space-y-4">
            {allErrors.length > 0 && (
              <div role="alert" className="rounded-md bg-bad-bg text-bad p-4 font-semibold">
                <p>Corrige esto antes de guardar:</p>
                <ul className="list-disc pl-5 mt-1 font-medium">
                  {allErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
            <Card className="p-4" as="div">
              <p className="font-extrabold">
                {fmtDate(m.measured_at)} · {METHOD_LABEL[m.method]}
                {final.formula !== 'manual' && ` · ${formulaById(final.formula)!.short}`}
              </p>
              {prev && <p className="text-sm text-ink-2">Comparada con la del {fmtDate(prev.measured_at)}</p>}
            </Card>
            {(
              [
                ['composition', 'Composición', COMPOSITION],
                ['girths', 'Perímetros', GIRTHS],
                ['skinfolds', 'Pliegues', SKINFOLDS],
              ] as const
            ).map(([group, title, defs]) => {
              const rows = defs.filter((d) => valueOf(final, group, d.key) != null)
              if (!rows.length) return null
              return (
                <section key={group}>
                  <h2 className="font-extrabold mb-1">{title}</h2>
                  <table className="w-full text-sm num">
                    <thead className="sr-only">
                      <tr>
                        <th>Métrica</th>
                        <th>Valor</th>
                        <th>Cambio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((d) => (
                        <tr key={d.key} className="border-t border-line">
                          <th scope="row" className="py-2 text-left font-medium">
                            {d.label}
                          </th>
                          <td className="py-2 text-right font-extrabold">
                            {fmtNum(valueOf(final, group, d.key), d.decimals)} <span className="text-ink-2 font-semibold text-xs">{d.unit}</span>
                          </td>
                          <td className="py-2 text-right w-36">
                            <Delta group={group} mkey={d.key} goal={athlete.goal} from={valueOf(prev, group, d.key)} to={valueOf(final, group, d.key)} size="sm" />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )
            })}
            <TextArea label="Notas de la medición" value={m.notes} onChange={(e) => setM({ ...m, notes: e.target.value })} placeholder="Condiciones: ayunas, hora, hidratación…" />
          </div>
        )}
      </div>

      {/* Barra de acción al alcance del pulgar */}
      <div className="sticky bottom-0 -mx-4 px-4 py-3 mt-6 bg-bg/95 backdrop-blur border-t border-line pb-safe flex gap-3">
        {idx > 0 && (
          <Button type="button" variant="ghost" size="lg" onClick={() => go(steps[idx - 1])}>
            Atrás
          </Button>
        )}
        {step === 'revisar' ? (
          <Button type="button" size="lg" className="flex-1" onClick={submit} disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar medición'}
          </Button>
        ) : (
          <Button type="button" size="lg" className="flex-1" onClick={next}>
            Siguiente: {STEP_LABEL[steps[idx + 1]]}
          </Button>
        )}
      </div>
    </form>
  )
}
