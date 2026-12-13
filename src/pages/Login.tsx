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
    <main className="min-h-dvh grid lg:grid-cols-[1.15fr_1fr]">
      <section className="dark relative overflow-hidden bg-night text-ink p-7 sm:p-10 lg:p-14 flex flex-col justify-between gap-10 min-h-[62dvh] lg:min-h-dvh">
        <div aria-hidden className="contours contours-move absolute inset-0 opacity-70" />
        <div aria-hidden className="float absolute -left-24 top-1/3 size-80 rounded-full bg-[#2d5fff]/40 blur-3xl" />
        <div aria-hidden className="absolute -right-20 -top-20 size-72 rounded-full bg-[#ff5c39]/30 blur-3xl" />

        <p className="relative font-display text-3xl font-extrabold tracking-tight leading-none">
          pliegue<span className="text-lime">.</span>
        </p>

        <div className="relative">
          <h1 className="text-[2.6rem] sm:text-6xl lg:text-7xl font-extrabold leading-[0.92] max-w-[12ch]">
            Mide. Compara. <span className="text-lime">Progresa.</span>
          </h1>
          <p className="mt-5 text-lg text-ink-2 max-w-[40ch]">Pliegues, fotos de progreso, agenda y cobros de tus atletas. Todo en el móvil, en segundos.</p>
        </div>

        {/* Muestra visual de lo que verá: tarjetas flotantes con datos ficticios */}
        <div aria-hidden className="relative h-36 sm:h-40 max-w-md">
          <div className="float absolute left-0 top-2 rounded-lg bg-white text-[#12132b] px-4 py-3 shadow-2 rotate-[-4deg]">
            <p className="text-xs font-semibold text-[#555873]">Grasa corporal</p>
            <p className="font-display text-3xl font-bold">
              12,4<span className="text-base"> %</span>
            </p>
            <p className="text-sm font-semibold text-[#0b7a4b]">↓ −1,8 % en 8 semanas</p>
          </div>
          <div className="float absolute left-44 sm:left-52 top-10 rounded-lg bg-lime text-[#10112a] px-4 py-3 shadow-2 rotate-[5deg] [animation-delay:-3s]">
            <p className="text-xs font-semibold">Masa magra</p>
            <p className="font-display text-3xl font-bold">
              +2,1<span className="text-base"> kg</span>
            </p>
          </div>
        </div>
      </section>

      <section className="p-7 sm:p-10 lg:p-14 flex flex-col justify-center max-w-md w-full mx-auto">
        <h2 className="text-3xl font-bold">Empieza ya</h2>
        <p className="text-ink-2 mt-2">Prueba la app con 10 atletas ficticios. Los datos se guardan solo en este navegador.</p>
        <Button size="lg" className="mt-7 w-full text-lg" onClick={() => void startDemo()}>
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
        <p className="mt-10 text-sm text-ink-2">La política de privacidad y el aviso legal están en Ajustes.</p>
      </section>
    </main>
  )
}
