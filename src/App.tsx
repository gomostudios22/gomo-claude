import { ls } from './lib/platform'
import { lazy, Suspense, useEffect } from 'react'
import { createBrowserRouter, createMemoryRouter, Navigate, RouterProvider } from 'react-router'
import { IS_ARTIFACT } from './lib/platform'
import { ConfirmHost } from './components/Confirm'
import Layout from './components/Layout'
import { Skeleton, Toaster } from './components/ui'
import { startDemo, startSupabase, useStore } from './data/store'
import { supabase } from './data/backend'
import Login from './pages/Login'

const Home = lazy(() => import('./pages/Home'))
const Athletes = lazy(() => import('./pages/Athletes'))
const AthleteForm = lazy(() => import('./pages/AthleteForm'))
const AthleteDetail = lazy(() => import('./pages/AthleteDetail'))
const MeasurementForm = lazy(() => import('./pages/MeasurementForm'))
const Agenda = lazy(() => import('./pages/Agenda'))
const Billing = lazy(() => import('./pages/Billing'))
const Settings = lazy(() => import('./pages/Settings'))
const Legal = lazy(() => import('./pages/Legal'))

const Loading = () => (
  <div className="p-4 space-y-3" aria-busy="true" aria-label="Cargando">
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-28" />
    <Skeleton className="h-28" />
  </div>
)
const s = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>

const makeRouter = IS_ARTIFACT ? createMemoryRouter : createBrowserRouter
const router = makeRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: s(<Home />) },
      { path: '/atletas', element: s(<Athletes />) },
      { path: '/atletas/nuevo', element: s(<AthleteForm />) },
      { path: '/atletas/:id', element: s(<AthleteDetail />) },
      { path: '/atletas/:id/editar', element: s(<AthleteForm />) },
      { path: '/atletas/:id/medir', element: s(<MeasurementForm />) },
      { path: '/atletas/:id/mediciones/:mid', element: s(<MeasurementForm />) },
      { path: '/agenda', element: s(<Agenda />) },
      { path: '/cobros', element: s(<Billing />) },
      { path: '/ajustes', element: s(<Settings />) },
      { path: '/legal/:doc', element: s(<Legal />) },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
], IS_ARTIFACT ? undefined : { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })

export default function App() {
  const status = useStore((s) => s.status)
  const hasBackend = useStore((s) => !!s.backend)

  useEffect(() => {
    if (ls.getItem('pliegue:modo') === 'demo') void startDemo()
    else if (supabase)
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) void startSupabase(data.session.user.id)
      })
  }, [])

  return (
    <>
      {!hasBackend || status === 'idle' ? <Login /> : status === 'error' ? <Login /> : status === 'loading' ? <Loading /> : <RouterProvider router={router} />}
      <ConfirmHost />
      <Toaster />
    </>
  )
}
