import { lazy, Suspense } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, MessageCircle, Pencil, Ruler } from 'lucide-react'
import { useDB } from '../data/store'
import { Avatar, EmptyState, IconButton, PaymentBadge, Skeleton, Tabs } from '../components/ui'
import { GOAL_LABEL, LEVEL_LABEL } from '../lib/metrics'
import { ageAt } from '../lib/formulas'
import { fullName, waLink } from '../lib/format'
import { athletePayStatus } from '../lib/selectors'

const Summary = lazy(() => import('./athlete/Summary'))
const Measurements = lazy(() => import('./athlete/Measurements'))
const Photos = lazy(() => import('./athlete/Photos'))
const Compare = lazy(() => import('./athlete/Compare'))
const PlanPayments = lazy(() => import('./athlete/PlanPayments'))
const Appointments = lazy(() => import('./athlete/Appointments'))
const Notes = lazy(() => import('./athlete/Notes'))

const TABS = [
  ['resumen', 'Resumen'],
  ['mediciones', 'Mediciones'],
  ['fotos', 'Fotos'],
  ['comparativas', 'Comparativas'],
  ['pagos', 'Plan y pagos'],
  ['citas', 'Citas'],
  ['notas', 'Notas'],
] as const
export type TabId = (typeof TABS)[number][0]

export default function AthleteDetail() {
  const { id } = useParams()
  const db = useDB()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as TabId) || 'resumen'
  const a = db.athletes.find((x) => x.id === id)

  if (!a)
    return (
      <EmptyState title="No encontramos este atleta" action={<Link to="/atletas" className="font-semibold text-accent-ink">Volver a atletas</Link>}>
        Puede que se haya eliminado.
      </EmptyState>
    )

  const setTab = (t: TabId) => {
    const p = new URLSearchParams(params)
    p.set('tab', t)
    setParams(p, { replace: true })
  }

  return (
    <div>
      <header className="pt-3 pb-4">
        <div className="flex items-center gap-1 -ml-2">
          <IconButton label="Volver" onClick={() => (history.length > 1 ? nav(-1) : nav('/atletas'))}>
            <ArrowLeft />
          </IconButton>
          <div className="flex-1" />
          {a.phone && (
            <a href={waLink(a.phone, `Hola ${a.first_name}, `)} target="_blank" rel="noreferrer" aria-label={`Escribir a ${a.first_name} por WhatsApp`} title="WhatsApp" className="size-11 grid place-items-center rounded-full hover:bg-surface-2">
              <MessageCircle className="size-5" />
            </a>
          )}
          <Link to={`/atletas/${a.id}/medir`} className="hidden lg:inline-flex items-center gap-2 min-h-11 px-5 mr-1 rounded-full bg-hero text-white font-semibold shadow-glow lift">
            <Ruler aria-hidden className="size-5" /> Nueva medición
          </Link>
          <Link to={`/atletas/${a.id}/editar`} aria-label="Editar ficha" title="Editar ficha" className="size-11 grid place-items-center rounded-full hover:bg-surface-2">
            <Pencil className="size-5" />
          </Link>
        </div>
        <div className="dark relative overflow-hidden mt-2 rounded-xl bg-night text-ink p-5 sm:p-6 shadow-2">
          <div aria-hidden className="contours absolute inset-0 opacity-60" />
          <div aria-hidden className="absolute -right-16 -top-20 size-60 rounded-full bg-[#7b4dff]/45 blur-3xl" />
          <div className="relative flex items-center gap-4">
            <span className="rounded-full p-[3px] bg-gradient-to-br from-lime via-accent to-hot shrink-0">
              <span className="block rounded-full ring-3 ring-night">
                <Avatar name={fullName(a)} path={a.photo_path} size={72} />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-3xl sm:text-4xl font-extrabold leading-[0.95]">{fullName(a)}</h1>
              <p className="text-ink-2 text-sm mt-1">
                {ageAt(a.birth_date)} años · {a.sport || 'Sin deporte'} · {LEVEL_LABEL[a.level]}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2 items-center">
                <span className="rounded-full bg-lime text-night text-xs font-bold px-2.5 py-1">{GOAL_LABEL[a.goal]}</span>
                <PaymentBadge status={athletePayStatus(db, a.id)} small />
                {!a.active && <span className="text-xs font-semibold text-ink-2">Inactivo</span>}
              </div>
            </div>
          </div>
        </div>
        {(a.allergies || a.injuries) && (
          <p className="mt-3 text-sm rounded-lg bg-warn-bg text-warn px-3 py-2 font-semibold">
            {[a.allergies && `Alergias: ${a.allergies}`, a.injuries && `Lesiones: ${a.injuries}`].filter(Boolean).join(' · ')}
          </p>
        )}
      </header>

      <Tabs label="Secciones del atleta" tabs={TABS as unknown as [TabId, string][]} value={tab} onChange={setTab} />

      <div role="tabpanel" id={'panel-' + tab} aria-labelledby={'tab-' + tab} className="pt-4">
        <Suspense fallback={<Skeleton className="h-64" />}>
          {tab === 'resumen' && <Summary athlete={a} />}
          {tab === 'mediciones' && <Measurements athlete={a} />}
          {tab === 'fotos' && <Photos athlete={a} />}
          {tab === 'comparativas' && <Compare athlete={a} />}
          {tab === 'pagos' && <PlanPayments athlete={a} />}
          {tab === 'citas' && <Appointments athlete={a} />}
          {tab === 'notas' && <Notes athlete={a} />}
        </Suspense>
      </div>

      {/* Acción principal siempre a mano */}
      <Link to={`/atletas/${a.id}/medir`} className="lg:hidden fixed right-4 bottom-[6.5rem] z-30 inline-flex items-center gap-2 h-14 pl-5 pr-6 rounded-full bg-hero text-white font-semibold shadow-glow active:scale-95 transition">
        <Ruler aria-hidden className="size-5" /> Medir
      </Link>
    </div>
  )
}
