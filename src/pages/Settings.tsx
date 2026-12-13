import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Download, LogOut, RotateCcw, Trash2 } from 'lucide-react'
import { deleteAthleteCompletely, resetDemo, saveProfile, signOut, uploadFile, useDB, useStore } from '../data/store'
import { Avatar, Button, Card, PageHeader, Segmented, Select, TextField, toast } from '../components/ui'
import { fullName } from '../lib/format'
import type { DB } from '../lib/types'

type Theme = 'claro' | 'oscuro' | 'sistema'
function applyTheme(t: Theme) {
  if (t === 'sistema') localStorage.removeItem('pliegue:tema')
  else localStorage.setItem('pliegue:tema', t)
  const dark = t === 'sistema' ? matchMedia('(prefers-color-scheme: dark)').matches : t === 'oscuro'
  document.documentElement.classList.toggle('dark', dark)
}

function downloadJson(data: unknown, name: string) {
  const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = u
  a.download = name
  a.click()
  URL.revokeObjectURL(u)
}

export default function Settings() {
  const db = useDB()
  const profile = useStore((s) => s.profile)!
  const kind = useStore((s) => s.backend?.kind)
  const [p, setP] = useState(profile)
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('pliegue:tema') as Theme) || 'sistema')
  const [who, setWho] = useState(db.athletes[0]?.id ?? '')
  useEffect(() => setP(profile), [profile])

  async function saveP(e: React.FormEvent) {
    e.preventDefault()
    try {
      await saveProfile({ ...p, stale_weeks: Math.min(52, Math.max(1, p.stale_weeks || 6)) })
      toast.ok('Ajustes guardados')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  async function onLogo(f?: File) {
    if (!f) return
    const path = `perfil/logo-${Date.now()}.${f.name.split('.').pop() || 'png'}`
    await uploadFile(path, f)
    const next = { ...p, logo_path: path }
    setP(next)
    await saveProfile(next)
    toast.ok('Logo actualizado')
  }

  function exportAthlete() {
    const a = db.athletes.find((x) => x.id === who)
    if (!a) return
    const pick = <K extends keyof DB>(k: K) => (db[k] as { athlete_id?: string }[]).filter((r) => r.athlete_id === who)
    downloadJson(
      { exportado: new Date().toISOString(), atleta: a, mediciones: pick('measurements'), fotos: pick('photos'), planes: pick('plans'), pagos: pick('payments'), citas: pick('appointments'), notas: pick('notes') },
      `datos-${a.first_name.toLowerCase()}-${a.last_name.split(' ')[0]?.toLowerCase() ?? ''}.json`,
    )
    toast.ok('Datos del atleta exportados')
  }

  async function deleteAthlete() {
    const a = db.athletes.find((x) => x.id === who)
    if (!a) return
    const typed = prompt(`Vas a borrar para siempre a ${fullName(a)} con todas sus mediciones, fotos, pagos y citas.\n\nEscribe BORRAR para confirmar.`)
    if (typed?.trim().toUpperCase() !== 'BORRAR') return
    await deleteAthleteCompletely(a.id)
    setWho(db.athletes.find((x) => x.id !== a.id)?.id ?? '')
    toast.ok('Atleta y todos sus datos borrados')
  }

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Ajustes" />

      <Card className="p-4">
        <form onSubmit={saveP} className="space-y-4">
          <h2 className="font-extrabold">Tu consulta</h2>
          <div className="flex items-center gap-4">
            <Avatar name={p.business_name || 'Logo'} path={p.logo_path} size={64} />
            <label className="inline-flex items-center min-h-11 px-4 rounded-md border border-control font-semibold text-sm cursor-pointer hover:bg-surface-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent">
              {p.logo_path ? 'Cambiar logo' : 'Subir logo'}
              <input type="file" accept="image/png,image/jpeg,image/svg+xml" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} />
            </label>
          </div>
          <p className="text-sm text-ink-2 -mt-2">Aparece en los informes PDF.</p>
          <TextField label="Tu nombre" value={p.display_name} onChange={(e) => setP({ ...p, display_name: e.target.value })} />
          <TextField label="Nombre de la consulta" value={p.business_name} onChange={(e) => setP({ ...p, business_name: e.target.value })} hint="Aparece en las imágenes para redes." />
          <TextField label="Teléfono" type="tel" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} />
          <TextField label="Avisar si un atleta lleva sin medir más de (semanas)" inputMode="numeric" value={String(p.stale_weeks)} onChange={(e) => setP({ ...p, stale_weeks: Number(e.target.value.replace(/\D/g, '')) })} />
          <Button type="submit">Guardar ajustes</Button>
        </form>
      </Card>

      <Card className="p-4 space-y-3">
        <h2 className="font-extrabold">Apariencia</h2>
        <Segmented label="Tema" value={theme} options={[['claro', 'Claro'], ['oscuro', 'Oscuro'], ['sistema', 'Como el sistema']]} onChange={(t) => { setTheme(t); applyTheme(t) }} />
      </Card>

      <Card className="p-4 space-y-4">
        <h2 className="font-extrabold">Datos de un atleta (RGPD)</h2>
        <p className="text-sm text-ink-2">Derecho de acceso y portabilidad: exporta todos sus datos. Derecho de supresión: bórralo todo, incluidas las fotos.</p>
        {db.athletes.length ? (
          <>
            <Select label="Atleta" value={who} onChange={(e) => setWho(e.target.value)} options={db.athletes.map((a) => [a.id, fullName(a)])} />
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary" onClick={exportAthlete}>
                <Download aria-hidden className="size-5" /> Exportar sus datos
              </Button>
              <Button variant="danger" onClick={deleteAthlete}>
                <Trash2 aria-hidden className="size-5" /> Borrar todos sus datos
              </Button>
            </div>
          </>
        ) : (
          <p className="text-ink-2">No hay atletas.</p>
        )}
      </Card>

      <Card className="p-4 space-y-3">
        <h2 className="font-extrabold">Copia de seguridad</h2>
        <p className="text-sm text-ink-2">
          {kind === 'supabase' ? 'Supabase hace copias diarias automáticas de la base de datos. Además puedes descargar una copia completa cuando quieras.' : 'En la demo los datos viven solo en este navegador. Descarga una copia si quieres conservarlos.'}
        </p>
        <Button variant="secondary" onClick={() => downloadJson({ exportado: new Date().toISOString(), perfil: profile, ...db }, `copia-pliegue-${new Date().toISOString().slice(0, 10)}.json`)}>
          <Download aria-hidden className="size-5" /> Descargar copia completa
        </Button>
      </Card>

      <Card className="p-4 space-y-2">
        <h2 className="font-extrabold">Legal</h2>
        <ul className="space-y-1">
          <li><Link className="text-accent-ink font-semibold underline min-h-11 inline-flex items-center" to="/legal/privacidad">Política de privacidad</Link></li>
          <li><Link className="text-accent-ink font-semibold underline min-h-11 inline-flex items-center" to="/legal/aviso">Aviso legal</Link></li>
        </ul>
      </Card>

      <div className="flex flex-wrap gap-3">
        {kind === 'demo' && (
          <Button variant="secondary" onClick={async () => { if (confirm('¿Restablecer la demo? Se perderán los cambios que hayas hecho.')) { await resetDemo(); toast.ok('Demo restablecida') } }}>
            <RotateCcw aria-hidden className="size-5" /> Restablecer la demo
          </Button>
        )}
        <Button variant="ghost" onClick={() => void signOut()}>
          <LogOut aria-hidden className="size-5" /> Cerrar sesión
        </Button>
      </div>
    </div>
  )
}
