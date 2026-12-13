import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Camera } from 'lucide-react'
import { save, uploadFile, useDB, useStore } from '../data/store'
import { Avatar, Button, IconButton, PageHeader, Segmented, Select, TextArea, TextField, toast } from '../components/ui'
import { GOAL_LABEL, LEVEL_LABEL } from '../lib/metrics'
import { todayISO, uid } from '../lib/format'
import type { Athlete, Goal, Level } from '../lib/types'

export default function AthleteForm() {
  const { id } = useParams()
  const db = useDB()
  const owner = useStore((s) => s.backend!.userId)
  const nav = useNavigate()
  const existing = db.athletes.find((a) => a.id === id)
  const [a, setA] = useState<Athlete>(
    () =>
      existing ?? {
        id: uid(),
        owner_id: owner,
        first_name: '',
        last_name: '',
        photo_path: null,
        birth_date: '',
        sex: 'mujer',
        phone: '',
        email: '',
        sport: '',
        level: 'amateur',
        goal: 'perder_grasa',
        injuries: '',
        allergies: '',
        private_notes: '',
        consent_at: null,
        consent_doc_path: null,
        active: true,
        created_at: new Date().toISOString(),
      },
  )
  const [photo, setPhoto] = useState<File | null>(null)
  const [consentDoc, setConsentDoc] = useState<File | null>(null)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const up = <K extends keyof Athlete>(k: K, v: Athlete[K]) => setA((x) => ({ ...x, [k]: v }))

  const errors = {
    first_name: !a.first_name.trim() ? 'Escribe el nombre.' : null,
    birth_date: !a.birth_date ? 'Indica la fecha de nacimiento: se usa en las fórmulas de % de grasa.' : a.birth_date > todayISO() ? 'La fecha no puede ser futura.' : null,
    phone: a.phone && a.phone.replace(/\D/g, '').length < 9 ? 'El teléfono debe tener al menos 9 cifras.' : null,
    consent: !a.consent_at ? 'Sin el consentimiento firmado no se pueden guardar datos de salud.' : null,
  }
  const invalid = Object.values(errors).some(Boolean)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setTried(true)
    if (invalid) {
      toast.error('Revisa los campos marcados.')
      return
    }
    setBusy(true)
    try {
      let row = { ...a, first_name: a.first_name.trim(), last_name: a.last_name.trim() }
      if (photo) {
        const path = `atletas/${a.id}/perfil-${Date.now()}.${photo.name.split('.').pop() || 'jpg'}`
        await uploadFile(path, photo)
        row = { ...row, photo_path: path }
      }
      if (consentDoc) {
        const path = `atletas/${a.id}/consentimiento-${Date.now()}.${consentDoc.name.split('.').pop() || 'pdf'}`
        await uploadFile(path, consentDoc)
        row = { ...row, consent_doc_path: path }
      }
      await save('athletes', row)
      toast.ok(existing ? 'Ficha guardada' : 'Atleta dado de alta')
      nav(existing ? `/atletas/${a.id}` : `/atletas/${a.id}?nuevo=1`, { replace: true })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const err = (k: keyof typeof errors) => (tried ? errors[k] : null)
  const preview = photo ? URL.createObjectURL(photo) : null

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl">
      <PageHeader
        title={existing ? 'Editar ficha' : 'Nuevo atleta'}
        back={
          <IconButton label="Volver" type="button" onClick={() => nav(-1)}>
            <ArrowLeft />
          </IconButton>
        }
      />

      <div className="space-y-5">
        <div className="flex items-center gap-4">
          {preview ? <img src={preview} alt="" className="size-18 rounded-full object-cover" /> : <Avatar name={`${a.first_name || '?'} ${a.last_name}`} path={a.photo_path} size={72} />}
          <label className="inline-flex items-center gap-2 min-h-11 px-4 rounded-md border border-control font-semibold text-sm cursor-pointer hover:bg-surface-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent">
            <Camera aria-hidden className="size-5" /> {a.photo_path || photo ? 'Cambiar foto' : 'Añadir foto'}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <TextField label="Nombre" autoComplete="off" value={a.first_name} onChange={(e) => up('first_name', e.target.value)} error={err('first_name')} autoFocus={!existing} />
          <TextField label="Apellidos" autoComplete="off" value={a.last_name} onChange={(e) => up('last_name', e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Fecha de nacimiento" type="date" max={todayISO()} value={a.birth_date} onChange={(e) => up('birth_date', e.target.value)} error={err('birth_date')} />
          <Segmented label="Sexo" value={a.sex} options={[['mujer', 'Mujer'], ['hombre', 'Hombre']]} onChange={(v) => up('sex', v)} />
        </div>
        <Segmented label="Objetivo" value={a.goal} options={Object.entries(GOAL_LABEL) as [Goal, string][]} onChange={(v) => up('goal', v)} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Deporte" value={a.sport} onChange={(e) => up('sport', e.target.value)} placeholder="Triatlón, pádel…" />
          <Select label="Nivel" value={a.level} onChange={(e) => up('level', e.target.value as Level)} options={Object.entries(LEVEL_LABEL) as [Level, string][]} />
        </div>
        <TextField label="Teléfono (WhatsApp)" type="tel" inputMode="tel" autoComplete="off" value={a.phone} onChange={(e) => up('phone', e.target.value)} error={err('phone')} placeholder="600 123 456" />

        {/* Consentimiento RGPD */}
        <fieldset className={'rounded-lg border p-4 ' + (err('consent') ? 'border-bad border-2' : 'border-line bg-surface')}>
          <legend className="px-1 font-extrabold">Consentimiento de datos de salud</legend>
          <label className="flex items-start gap-3 min-h-11 cursor-pointer">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--c-accent)] shrink-0" checked={!!a.consent_at} onChange={(e) => up('consent_at', e.target.checked ? todayISO() : null)} />
            <span>El atleta ha firmado por escrito el consentimiento para el tratamiento de sus datos de salud y fotografías (art. 9 RGPD).</span>
          </label>
          {a.consent_at && (
            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              <TextField label="Fecha de la firma" type="date" max={todayISO()} value={a.consent_at} onChange={(e) => up('consent_at', e.target.value)} />
              <label className="block">
                <span className="block text-sm font-semibold mb-1.5">Documento firmado (opcional)</span>
                <input type="file" accept="application/pdf,image/*" onChange={(e) => setConsentDoc(e.target.files?.[0] ?? null)} className="block w-full text-sm file:mr-3 file:min-h-11 file:px-4 file:rounded-md file:border file:border-control file:bg-surface file:font-semibold file:text-ink" />
                {a.consent_doc_path && !consentDoc && <span className="text-sm text-ink-2">Ya hay un documento guardado.</span>}
              </label>
            </div>
          )}
          {err('consent') && (
            <p role="alert" className="mt-2 text-sm text-bad font-semibold">
              {err('consent')}
            </p>
          )}
        </fieldset>

        <details open={!!existing} className="rounded-lg border border-line bg-surface">
          <summary className="cursor-pointer min-h-12 px-4 flex items-center font-semibold">Más datos: email, lesiones, alergias y notas</summary>
          <div className="p-4 pt-0 space-y-4">
            <TextField label="Email" type="email" value={a.email} onChange={(e) => up('email', e.target.value)} />
            <TextArea label="Lesiones" value={a.injuries} onChange={(e) => up('injuries', e.target.value)} />
            <TextArea label="Alergias e intolerancias" value={a.allergies} onChange={(e) => up('allergies', e.target.value)} />
            <TextArea label="Notas privadas (no las verá el atleta)" value={a.private_notes} onChange={(e) => up('private_notes', e.target.value)} />
            {existing && (
              <label className="flex items-center gap-3 min-h-11">
                <input type="checkbox" className="size-5 accent-[var(--c-accent)]" checked={a.active} onChange={(e) => up('active', e.target.checked)} />
                Atleta activo
              </label>
            )}
          </div>
        </details>
      </div>

      <div className="sticky bottom-0 -mx-4 px-4 py-3 mt-6 bg-bg/95 backdrop-blur border-t border-line pb-safe flex gap-3">
        <Link to={existing ? `/atletas/${a.id}` : '/atletas'} className="inline-flex items-center justify-center min-h-14 px-5 rounded-md font-semibold hover:bg-surface-2">
          Cancelar
        </Link>
        <Button type="submit" size="lg" className="flex-1" disabled={busy}>
          {busy ? 'Guardando…' : existing ? 'Guardar ficha' : 'Dar de alta'}
        </Button>
      </div>
    </form>
  )
}
