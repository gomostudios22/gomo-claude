import { useSyncExternalStore } from 'react'
import { kv, ls } from '../lib/platform'
const { get, set, del } = kv
import type { DB, Profile, TableName } from '../lib/types'
import { EMPTY_DB, demoBackend, supabase, supabaseBackend, type Backend } from './backend'

type Status = 'idle' | 'loading' | 'ready' | 'error'

interface State {
  status: Status
  error: string | null
  offline: boolean
  backend: Backend | null
  db: DB
  profile: Profile | null
}

let state: State = { status: 'idle', error: null, offline: !navigator.onLine, backend: null, db: EMPTY_DB, profile: null }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const setState = (patch: Partial<State>) => {
  state = { ...state, ...patch }
  emit()
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => selector(state),
  )
}
export const useDB = () => useStore((s) => s.db)
export const getState = () => state

window.addEventListener('online', () => setState({ offline: false }))
window.addEventListener('offline', () => setState({ offline: true }))

const cacheKey = (b: Backend) => `cache2:${b.kind}:${b.userId}`

/** Arranca la sesión: carga los datos del backend o, sin conexión, la última copia local. */
export async function start(backend: Backend) {
  setState({ backend, status: 'loading', error: null })
  try {
    const [db, profile] = await Promise.all([backend.loadAll(), backend.loadProfile()])
    setState({ db, profile, status: 'ready' })
    void set(cacheKey(backend), { db, profile })
  } catch (e) {
    const cached = await get<{ db: DB; profile: Profile }>(cacheKey(backend))
    if (cached) setState({ ...cached, status: 'ready', offline: true })
    else setState({ status: 'error', error: errMsg(e) })
  }
}

export async function startDemo() {
  ls.setItem('pliegue:modo', 'demo')
  await start(demoBackend())
}

export async function signOut() {
  const b = state.backend
  if (b) await del(cacheKey(b))
  ls.removeItem('pliegue:modo')
  if (b?.kind === 'supabase') await supabase?.auth.signOut()
  setState({ backend: null, db: EMPTY_DB, profile: null, status: 'idle' })
}

/** Borra todos los datos de este navegador y deja la app vacía. */
export async function resetDemo() {
  await del('local:db')
  await startDemo()
}

/** Carga los atletas de ejemplo (ficticios) para enseñar la app. */
export async function loadExample() {
  const { buildSeed } = await import('./seed')
  const seed = await buildSeed()
  await set('local:db', seed.db)
  for (const [path, blob] of seed.files) await set('file:' + path, blob)
  await startDemo()
}

export async function startSupabase(userId: string) {
  if (!supabase) return
  await start(supabaseBackend(supabase, userId))
}

function need(): Backend {
  if (!state.backend) throw new Error('No hay sesión iniciada')
  return state.backend
}

/** Guarda una fila con actualización optimista; si falla, revierte y lanza el error. */
export async function save<T extends TableName>(table: T, row: DB[T][number]) {
  const b = need()
  if (state.offline && b.kind === 'supabase') throw new Error('Sin conexión: los cambios no se pueden guardar ahora. Puedes seguir consultando.')
  const prev = state.db
  const list = prev[table] as unknown as { id: string }[]
  const exists = list.some((r) => r.id === row.id)
  const next = exists ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row]
  setState({ db: { ...prev, [table]: next } })
  try {
    await b.upsert(table, row as { id: string })
    void set(cacheKey(b), { db: state.db, profile: state.profile })
  } catch (e) {
    setState({ db: prev })
    throw new Error(errMsg(e))
  }
}

export async function remove(table: TableName, id: string) {
  const b = need()
  const prev = state.db
  setState({ db: { ...prev, [table]: (prev[table] as unknown as { id: string }[]).filter((r) => r.id !== id) } })
  try {
    await b.remove(table, id)
  } catch (e) {
    setState({ db: prev })
    throw new Error(errMsg(e))
  }
}

export async function saveProfile(p: Profile) {
  const b = need()
  await b.saveProfile(p)
  setState({ profile: p })
}

export const uploadFile = (path: string, f: Blob) => need().uploadFile(path, f)
export const fileUrl = (path: string) => need().fileUrl(path)

/** Borrado completo de un atleta (derecho de supresión RGPD), incluidas sus fotos. */
export async function deleteAthleteCompletely(athleteId: string) {
  const b = need()
  const db = state.db
  const a = db.athletes.find((x) => x.id === athleteId)
  for (const p of db.photos.filter((p) => p.athlete_id === athleteId)) await b.removeFile(p.path).catch(() => {})
  if (a?.photo_path) await b.removeFile(a.photo_path).catch(() => {})
  if (a?.consent_doc_path) await b.removeFile(a.consent_doc_path).catch(() => {})
  // En Supabase las tablas hijas se borran en cascada; en demo las limpiamos a mano.
  if (b.kind === 'demo') {
    for (const t of ['measurements', 'photos', 'plans', 'payments', 'appointments', 'notes'] as const)
      for (const r of db[t].filter((r) => r.athlete_id === athleteId)) await b.remove(t, r.id)
  }
  await b.remove('athletes', athleteId)
  const strip = <T extends { athlete_id: string }>(l: T[]) => l.filter((r) => r.athlete_id !== athleteId)
  setState({
    db: {
      athletes: db.athletes.filter((x) => x.id !== athleteId),
      measurements: strip(db.measurements),
      photos: strip(db.photos),
      plans: strip(db.plans),
      payments: strip(db.payments),
      appointments: strip(db.appointments),
      notes: strip(db.notes),
    },
  })
}

export function errMsg(e: unknown) {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return 'Ha ocurrido un error inesperado.'
}
