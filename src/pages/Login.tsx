import { useState } from 'react'
import { supabase } from '../data/backend'
import { errMsg, startDemo, startSupabase, useStore } from '../data/store'
import { Button, TextField } from '../components/ui'

export default function Login() {
  const error = useStore((s) => s.error)
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(error)

  async function login(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMsg(null)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass })
    setBusy(false)
    if (error) return setMsg(error.message === 'Invalid login credentials' ? 'El email o la contraseña no son correctos.' : errMsg(error))
    await startSupabase(data.user.id)
  }

  return (
    <main className="min-h-dvh grid lg:grid-cols-2">
      <section className="bg-ink text-bg p-8 lg:p-14 flex flex-col justify-between gap-10">
        <p className="text-xl font-extrabold tracking-tight">Pliegue</p>
        <div>
          <h1 className="text-3xl lg:text-[3.4rem] leading-[1.02] font-extrabold tracking-tight max-w-[14ch]">Mide, compara y cobra sin salir de la consulta.</h1>
          <p className="mt-5 text-lg font-light max-w-[42ch] text-bg/85">Composición corporal, pliegues ISAK, fotos comparables, agenda y cobros de tus atletas en una sola herramienta.</p>
        </div>
        <dl className="grid grid-cols-3 gap-4 max-w-md num">
          {[
            ['< 2 min', 'por medición completa'],
            ['3 toques', 'para ver la evolución'],
            ['4', 'fórmulas de % graso'],
          ].map(([k, v]) => (
            <div key={v}>
              <dt className="sr-only">{v}</dt>
              <dd className="text-2xl font-extrabold text-[#7FA0FF]">{k}</dd>
              <dd className="text-sm text-bg/75">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="p-8 lg:p-14 flex flex-col justify-center max-w-md w-full mx-auto">
        <h2 className="text-2xl font-extrabold tracking-tight">Entrar</h2>
        <p className="text-ink-2 mt-1">Prueba la aplicación con 10 atletas ficticios. Los datos se guardan solo en este navegador.</p>
        <Button size="lg" className="mt-6 w-full" onClick={() => void startDemo()}>
          Entrar en la demo
        </Button>

        {supabase && (
          <form onSubmit={login} className="mt-10 space-y-4" noValidate>
            <p className="text-sm font-semibold text-ink-2">O entra con tu cuenta</p>
            <TextField label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextField label="Contraseña" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} />
            <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={busy || !email || !pass}>
              {busy ? 'Entrando…' : 'Entrar con mi cuenta'}
            </Button>
          </form>
        )}
        {msg && (
          <p role="alert" className="mt-4 text-bad font-semibold">
            {msg}
          </p>
        )}
        <p className="mt-10 text-sm text-ink-2">
          Al usar la aplicación aceptas la <a className="underline text-accent-ink" href="/legal/privacidad">política de privacidad</a> y el <a className="underline text-accent-ink" href="/legal/aviso">aviso legal</a>.
        </p>
      </section>
    </main>
  )
}
