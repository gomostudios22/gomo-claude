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
      <aside className="hidden lg:flex flex-col gap-1 border-r border-line bg-surface p-4 sticky top-0 h-dvh">
        <div className="px-3 py-4 mb-2">
          <p className="text-lg font-semibold tracking-tight">Pliegue</p>
          <p className="text-sm text-ink-2 truncate">{profile?.business_name || 'Tu consulta'}</p>
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex items-center gap-3 min-h-11 px-3 rounded-md font-medium transition-colors', isActive ? 'bg-accent-soft text-accent-ink' : 'text-ink-2 hover:text-ink hover:bg-surface-2')}>
              <Icon aria-hidden className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-3 space-y-2 text-xs text-ink-2">
          {demo && <p>Los datos se guardan solo en este navegador.</p>}
          <p>© 2026 Juan Peláez · v1.0</p>
        </div>
      </aside>

      <div className="min-w-0">
        {offline && (
          <div role="status" className="sticky top-0 z-30 bg-warn-bg text-warn font-semibold text-sm px-4 py-2 flex items-center gap-2">
            <WifiOff aria-hidden className="size-4" /> Sin conexión. Puedes consultar los datos guardados.
          </div>
        )}
        <main id="main" className={cx('mx-auto max-w-5xl px-4 lg:px-8', focusMode ? 'pb-8' : 'pb-28 lg:pb-12')}>
          <Outlet />
        </main>
      </div>

      {!focusMode && (
        <nav aria-label="Principal" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-t border-line pb-safe">
          <ul className="grid grid-cols-5">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={({ isActive }) => cx('flex flex-col items-center justify-center gap-1 min-h-16 text-xs font-medium transition-colors', isActive ? 'text-accent-ink' : 'text-ink-2')}>
                  {({ isActive }) => (
                    <>
                      <span className={cx('grid place-items-center h-7 w-12 rounded-full transition-colors', isActive && 'bg-accent-soft')}>
                        <Icon aria-hidden className="size-5" />
                      </span>
                      {label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  )
}
