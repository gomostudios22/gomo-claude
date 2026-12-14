import { NavLink, Outlet, useLocation } from 'react-router'
import { CalendarDays, Home, Settings, Users, Wallet, WifiOff } from 'lucide-react'
import { useEffect } from 'react'
import { useStore } from '../data/store'
import { cx } from './ui'

const NAV = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/atletas', label: 'Atletas', icon: Users },
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/cobros', label: 'Cobros', icon: Wallet },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export default function Layout() {
  const offline = useStore((s) => s.offline)
  const profile = useStore((s) => s.profile)
  const demo = useStore((s) => s.backend?.kind === 'demo')
  const { pathname } = useLocation()
  // Formularios a pantalla completa: sin navegación inferior para dejar sitio a la barra de acción
  const focusMode = /\/(medir|mediciones\/|nuevo|editar)/.test(pathname)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 bg-ink text-bg px-4 py-3 rounded-md">
        Saltar al contenido
      </a>
      <aside className="dark hidden lg:flex flex-col gap-1 bg-night text-ink p-4 sticky top-0 h-dvh overflow-hidden">
        <div aria-hidden className="contours absolute inset-0 opacity-40 pointer-events-none" />
        <div className="relative px-3 py-5 mb-3">
          <p className="font-display text-[1.7rem] font-extrabold tracking-tight leading-none">
            pliegue<span className="text-lime">.</span>
          </p>
          <p className="text-sm text-ink-2 truncate mt-1">{profile?.business_name || 'Tu consulta'}</p>
        </div>
        <nav aria-label="Principal" className="relative flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex items-center gap-3 min-h-12 px-3 rounded-full font-semibold transition-colors', isActive ? 'bg-lime text-night' : 'text-ink-2 hover:text-ink hover:bg-white/8')}>
              <Icon aria-hidden className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="relative mt-auto px-3 space-y-2 text-xs text-ink-2">
          {demo && <p>Modo demostración: datos ficticios guardados solo en este navegador.</p>}
          <p>© 2026 Juan Peláez · v1.0</p>
        </div>
      </aside>

      <div className="min-w-0">
        {offline && (
          <div role="status" className="sticky top-0 z-30 bg-warn-bg text-warn font-semibold text-sm px-4 py-2 flex items-center gap-2">
            <WifiOff aria-hidden className="size-4" /> Sin conexión. Puedes consultar los datos guardados.
          </div>
        )}
        <main id="main" className={cx('mx-auto max-w-5xl px-4 lg:px-8', focusMode ? 'pb-8' : 'pb-32 lg:pb-12')}>
          <Outlet />
        </main>
      </div>

      {!focusMode && (
        <nav aria-label="Principal" className="dark lg:hidden fixed bottom-3 inset-x-3 z-40 rounded-full bg-night/95 backdrop-blur-md text-ink shadow-2 ring-1 ring-white/10 mb-[env(safe-area-inset-bottom)]">
          <ul className="grid grid-cols-5 p-1.5">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={({ isActive }) => cx('flex flex-col items-center justify-center gap-0.5 min-h-14 rounded-full text-[0.7rem] font-semibold transition-all duration-300', isActive ? 'bg-lime text-night' : 'text-ink-2 hover:text-ink')}>
                  <Icon aria-hidden className="size-5" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  )
}
