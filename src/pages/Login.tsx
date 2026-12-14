import { useState } from 'react'
import { supabase } from '../data/backend'
import { errMsg, startDemo, startSupabase, useStore } from '../data/store'
import { Button, TextField } from '../components/ui'
import Shader from '../components/Shader'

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
    <main className="min-h-dvh grid lg:grid-cols-[1.1fr_1fr]">
      <section className="relative overflow-hidden p-7 sm:p-10 lg:p-14 flex flex-col justify-between gap-16 min-h-[52dvh] lg:min-h-dvh">
        <Shader className="absolute inset-0" />
        <p className="relative text-lg font-semibold tracking-tight">Pliegue</p>
        <div className="relative">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.02] max-w-[13ch]">Tu consulta de nutrición deportiva, en el bolsillo.</h1>
          <p className="mt-4 text-lg text-ink-2 max-w-[38ch]">Mediciones, fotos de progreso, agenda y cobros de tus atletas.</p>
        </div>
      </section>

      <section className="p-7 sm:p-10 lg:p-14 flex flex-col justify-center max-w-md w-full mx-auto">
        <h2 className="text-2xl font-semibold">Entrar</h2>
        <p className="text-ink-2 mt-2">La app empieza vacía. Tus datos se guardan solo en este navegador.</p>
        <Button size="lg" className="mt-6 w-full" onClick={() => void startDemo()}>
          Empezar
        </Button>

        {supabase && (
          <form onSubmit={login} className="mt-10 space-y-4" noValidate>
            <p className="text-sm font-medium text-ink-2">O entra con tu cuenta</p>
            <TextField label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextField label="Contraseña" type="password" autoComplete="current-password" required value={pass} onChange={(e) => setPass(e.target.value)} />
            <Button type="submit" variant="secondary" size="lg" className="w-full" disabled={busy || !email || !pass}>
              {busy ? 'Entrando…' : 'Entrar con mi cuenta'}
            </Button>
          </form>
        )}
        {msg && (
          <p role="alert" className="mt-4 text-bad font-medium">
            {msg}
          </p>
        )}
        <p className="mt-10 text-sm text-ink-2">La política de privacidad y el aviso legal están en Ajustes.</p>
      </section>
    </main>
  )
}
