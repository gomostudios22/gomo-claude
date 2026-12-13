import { useMemo, useState } from 'react'
import { Camera, Images, Trash2 } from 'lucide-react'
import { remove, useDB } from '../../data/store'
import { Button, EmptyState, IconButton, Sheet, toast, useFileUrl } from '../../components/ui'
import { ask } from '../../components/Confirm'
import PhotoCapture from '../../components/PhotoCapture'
import { VIEW_LABEL } from '../../lib/metrics'
import { fmtDate } from '../../lib/format'
import type { Athlete, Photo, PhotoView } from '../../lib/types'

function Thumb({ p, onOpen }: { p: Photo; onOpen: () => void }) {
  const url = useFileUrl(p.path)
  return (
    <button onClick={onOpen} className="block w-full aspect-[3/4] rounded-md overflow-hidden bg-surface-2 hover:opacity-90" aria-label={`Ver foto ${VIEW_LABEL[p.view]} del ${fmtDate(p.taken_at)}`}>
      {url && <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />}
    </button>
  )
}

function Big({ p }: { p: Photo }) {
  const url = useFileUrl(p.path)
  return url ? <img src={url} alt={`${VIEW_LABEL[p.view]}, ${fmtDate(p.taken_at)}`} className="w-full rounded-md" /> : null
}

export default function Photos({ athlete: a }: { athlete: Athlete }) {
  const db = useDB()
  const [cap, setCap] = useState(false)
  const [open, setOpen] = useState<Photo | null>(null)
  const sessions = useMemo(() => {
    const m = new Map<string, Partial<Record<PhotoView, Photo>>>()
    for (const p of db.photos.filter((p) => p.athlete_id === a.id)) {
      const s = m.get(p.taken_at) ?? {}
      s[p.view] = p
      m.set(p.taken_at, s)
    }
    return [...m.entries()].sort((x, y) => y[0].localeCompare(x[0]))
  }, [db, a.id])

  return (
    <div className="space-y-5">
      <Button onClick={() => setCap(true)} size="lg" variant="secondary" className="w-full sm:w-auto">
        <Camera aria-hidden className="size-5" /> Nueva sesión de fotos
      </Button>
      {sessions.length === 0 ? (
        <EmptyState icon={<Images />} title="Sin fotos">Haz la primera sesión: la guía de encuadre te ayudará a repetir la misma postura y distancia cada vez.</EmptyState>
      ) : (
        sessions.map(([date, views]) => (
          <section key={date}>
            <h2 className="font-extrabold mb-2">{fmtDate(date)}</h2>
            <div className="grid grid-cols-3 gap-2">
              {(['frontal', 'lateral', 'espalda'] as const).map((v) => (
                <figure key={v} className="m-0">
                  {views[v] ? <Thumb p={views[v]} onOpen={() => setOpen(views[v]!)} /> : <div className="aspect-[3/4] rounded-md border-2 border-dashed border-line grid place-items-center text-xs text-ink-2">Sin foto</div>}
                  <figcaption className="text-xs text-ink-2 mt-1 text-center">{VIEW_LABEL[v]}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ))
      )}
      <PhotoCapture open={cap} onClose={() => setCap(false)} athleteId={a.id} />
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `${VIEW_LABEL[open.view]} · ${fmtDate(open.taken_at)}` : ''}
        footer={open && (
          <IconButton label="Eliminar foto" className="text-bad" onClick={async () => {
            if (!(await ask({ title: '¿Eliminar esta foto?', confirm: 'Eliminar foto', danger: true }))) return
            await remove('photos', open.id)
            toast.ok('Foto eliminada')
            setOpen(null)
          }}><Trash2 /></IconButton>
        )}>
        {open && <Big p={open} />}
      </Sheet>
    </div>
  )
}
