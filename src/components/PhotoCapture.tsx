import { useEffect, useRef, useState } from 'react'
import { Camera, RotateCcw, Upload } from 'lucide-react'
import { Button, Sheet, TextField, toast } from './ui'
import { uploadFile, save, useStore } from '../data/store'
import { todayISO, uid } from '../lib/format'
import { VIEW_LABEL } from '../lib/metrics'
import type { PhotoView } from '../lib/types'

const VIEWS: PhotoView[] = ['frontal', 'lateral', 'espalda']
const TIPS: Record<PhotoView, string> = {
  frontal: 'De frente, brazos ligeramente separados del cuerpo, pies en la marca.',
  lateral: 'Perfil derecho, brazos relajados y la oreja alineada con el eje.',
  espalda: 'De espaldas, misma postura que la frontal.',
}

/** Guía de encuadre: misma distancia, altura y postura en cada sesión. */
export function FramingGuide({ view }: { view: PhotoView }) {
  return (
    <svg viewBox="0 0 300 400" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden preserveAspectRatio="xMidYMid meet">
      <g fill="none" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="1.5">
        <line x1="150" y1="0" x2="150" y2="400" strokeDasharray="4 6" />
        <line x1="40" y1="44" x2="260" y2="44" strokeDasharray="2 6" />
        <line x1="40" y1="372" x2="260" y2="372" />
        {view === 'lateral' ? (
          <path d="M150 48a22 22 0 1 1 0 44a22 22 0 1 1 0-44M138 96q-14 40 -10 90q2 50 8 80l-6 106M162 96q20 40 16 90q-4 50 -10 80l4 106" strokeWidth="2" strokeDasharray="6 5" />
        ) : (
          <path d="M150 48a22 22 0 1 1 0 44a22 22 0 1 1 0-44M106 104q44-14 88 0l4 80q-14 30 -10 70l-6 118M106 104l-4 80q14 30 10 70l6 118M106 108l-18 100M194 108l18 100" strokeWidth="2" strokeDasharray="6 5" />
        )}
        <rect x="118" y="366" width="64" height="12" rx="3" fill="#7FA0FF" fillOpacity="0.5" stroke="none" />
      </g>
      <text x="150" y="36" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontFamily="Geist Variable, sans-serif" fontWeight="600">
        Cabeza bajo esta línea
      </text>
      <text x="150" y="394" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontFamily="Geist Variable, sans-serif" fontWeight="600">
        Pies sobre la marca
      </text>
    </svg>
  )
}

export default function PhotoCapture({ open, onClose, athleteId }: { open: boolean; onClose: () => void; athleteId: string }) {
  const owner = useStore((s) => s.backend!.userId)
  const [date, setDate] = useState(todayISO())
  const [i, setI] = useState(0)
  const [shots, setShots] = useState<Partial<Record<PhotoView, Blob>>>({})
  const [camError, setCamError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const view = VIEWS[i]
  const shot = shots[view]

  useEffect(() => {
    if (!open || shot || i >= VIEWS.length) return
    let cancelled = false
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Este navegador no permite usar la cámara. Sube las fotos desde la galería.')
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment', aspectRatio: 3 / 4 }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream.current = s
        if (video.current) video.current.srcObject = s
        setCamError(null)
      })
      .catch(() => setCamError('No se pudo abrir la cámara. Revisa los permisos o sube las fotos desde la galería.'))
    return () => {
      cancelled = true
      stream.current?.getTracks().forEach((t) => t.stop())
      stream.current = null
    }
  }, [open, shot, i])

  useEffect(() => {
    if (!open) {
      setShots({})
      setI(0)
      setDate(todayISO())
    }
  }, [open])

  function capture() {
    const v = video.current
    if (!v || !v.videoWidth) return
    // Recorte a 3:4 centrado para que todas las fotos tengan el mismo encuadre
    const h = v.videoHeight
    const w = Math.min(v.videoWidth, Math.round((h * 3) / 4))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d')!.drawImage(v, (v.videoWidth - w) / 2, 0, w, h, 0, 0, w, h)
    c.toBlob((b) => b && setShots((s) => ({ ...s, [view]: b })), 'image/jpeg', 0.88)
  }

  async function saveAll() {
    setBusy(true)
    try {
      for (const v of VIEWS) {
        const b = shots[v]
        if (!b) continue
        const path = `atletas/${athleteId}/fotos/${date}-${v}-${Date.now()}.jpg`
        await uploadFile(path, b)
        await save('photos', { id: uid(), owner_id: owner, athlete_id: athleteId, taken_at: date, view: v, path, created_at: new Date().toISOString() })
      }
      toast.ok('Fotos guardadas')
      onClose()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const preview = shot ? URL.createObjectURL(shot) : null
  const count = Object.keys(shots).length

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Foto ${VIEW_LABEL[view]} (${i + 1} de 3)`}
      footer={
        <div className="flex gap-3">
          {shot ? (
            <>
              <Button variant="ghost" onClick={() => setShots((s) => ({ ...s, [view]: undefined }))}>
                <RotateCcw aria-hidden className="size-5" /> Repetir
              </Button>
              {i < 2 ? (
                <Button size="lg" className="flex-1" onClick={() => setI(i + 1)}>
                  Siguiente: {VIEW_LABEL[VIEWS[i + 1]]}
                </Button>
              ) : (
                <Button size="lg" className="flex-1" onClick={saveAll} disabled={busy}>
                  {busy ? 'Guardando…' : `Guardar ${count} fotos`}
                </Button>
              )}
            </>
          ) : (
            <>
              <label className="inline-flex items-center gap-2 min-h-14 px-4 rounded-md border border-control font-semibold cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent">
                <Upload aria-hidden className="size-5" /> Galería
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) setShots((s) => ({ ...s, [view]: f })) }} />
              </label>
              <Button size="lg" className="flex-1" onClick={capture} disabled={!!camError}>
                <Camera aria-hidden className="size-5" /> Hacer foto
              </Button>
              {count > 0 && i === 2 && (
                <Button variant="secondary" size="lg" onClick={saveAll} disabled={busy}>
                  Guardar {count}
                </Button>
              )}
            </>
          )}
        </div>
      }
    >
      <div className="space-y-3">
        {i === 0 && !shot && <TextField label="Fecha de las fotos" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />}
        <p className="text-sm text-ink-2">{TIPS[view]} Misma distancia, luz y fondo que en la sesión anterior.</p>
        <div className="relative aspect-[3/4] w-full max-h-[55dvh] mx-auto rounded-lg overflow-hidden bg-[#2e2e2b]">
          {preview ? (
            <img src={preview} alt={`Vista previa ${VIEW_LABEL[view]}`} className="absolute inset-0 w-full h-full object-cover" />
          ) : camError ? (
            <p className="absolute inset-0 grid place-items-center p-6 text-center text-white font-semibold">{camError}</p>
          ) : (
            <video ref={video} autoPlay playsInline muted className="absolute inset-0 w-full h-full object-cover" />
          )}
          <FramingGuide view={view} />
        </div>
        <div className="flex gap-2 justify-center" aria-hidden>
          {VIEWS.map((v, j) => (
            <span key={v} className={'h-1.5 w-10 rounded-full ' + (shots[v] ? 'bg-ink' : j === i ? 'bg-accent' : 'bg-surface-2')} />
          ))}
        </div>
      </div>
    </Sheet>
  )
}
