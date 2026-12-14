import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { kv } from '../lib/platform'
const { get, set, del } = kv
import type { DB, Profile, TableName } from '../lib/types'

export interface Backend {
  kind: 'demo' | 'supabase'
  userId: string
  loadAll(): Promise<DB>
  upsert(table: TableName, row: { id: string }): Promise<void>
  remove(table: TableName, id: string): Promise<void>
  loadProfile(): Promise<Profile>
  saveProfile(p: Profile): Promise<void>
  uploadFile(path: string, file: Blob): Promise<void>
  fileUrl(path: string): Promise<string>
  removeFile(path: string): Promise<void>
}

export const EMPTY_DB: DB = { athletes: [], measurements: [], photos: [], plans: [], payments: [], appointments: [], notes: [] }
export const TABLES = Object.keys(EMPTY_DB) as TableName[]

/* ---------------- Supabase ---------------- */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null
export const BUCKET = 'privado'

export function supabaseBackend(sb: SupabaseClient, userId: string): Backend {
  const signed = new Map<string, { url: string; exp: number }>()
  return {
    kind: 'supabase',
    userId,
    async loadAll() {
      const out = { ...EMPTY_DB } as DB
      const results = await Promise.all(TABLES.map((t) => sb.from(t).select('*')))
      results.forEach((r, i) => {
        if (r.error) throw r.error
        ;(out as unknown as Record<string, unknown[]>)[TABLES[i]] = r.data ?? []
      })
      return out
    },
    async upsert(table, row) {
      const { error } = await sb.from(table).upsert(row)
      if (error) throw error
    },
    async remove(table, id) {
      const { error } = await sb.from(table).delete().eq('id', id)
      if (error) throw error
    },
    async loadProfile() {
      const { data, error } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (error) throw error
      return data ?? defaultProfile(userId)
    },
    async saveProfile(p) {
      const { error } = await sb.from('profiles').upsert(p)
      if (error) throw error
    },
    async uploadFile(path, file) {
      const { error } = await sb.storage.from(BUCKET).upload(`${userId}/${path}`, file, { upsert: true, contentType: file.type })
      if (error) throw error
    },
    async fileUrl(path) {
      const hit = signed.get(path)
      if (hit && hit.exp > Date.now()) return hit.url
      // URL firmada de 1 hora: el bucket es privado
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(`${userId}/${path}`, 3600)
      if (error) throw error
      signed.set(path, { url: data.signedUrl, exp: Date.now() + 55 * 60 * 1000 })
      return data.signedUrl
    },
    async removeFile(path) {
      await sb.storage.from(BUCKET).remove([`${userId}/${path}`])
      signed.delete(path)
    },
  }
}

/* ---------------- Demo (local, IndexedDB) ---------------- */

export const DEMO_USER = '00000000-0000-4000-8000-000000000001'

export function demoBackend(): Backend {
  const urls = new Map<string, string>()
  return {
    kind: 'demo',
    userId: DEMO_USER,
    async loadAll() {
      let db = await get<DB>('demo:db')
      if (!db) {
        const { buildSeed } = await import('./seed')
        const seed = await buildSeed()
        db = seed.db
        await set('demo:db', db)
        for (const [path, blob] of seed.files) await set('file:' + path, blob)
      }
      return { ...EMPTY_DB, ...db }
    },
    async upsert(table, row) {
      const db = (await get<DB>('demo:db')) ?? EMPTY_DB
      const list = db[table] as unknown as { id: string }[]
      const i = list.findIndex((r) => r.id === row.id)
      if (i >= 0) list[i] = row
      else list.push(row)
      await set('demo:db', db)
    },
    async remove(table, id) {
      const db = (await get<DB>('demo:db')) ?? EMPTY_DB
      ;(db as unknown as Record<string, { id: string }[]>)[table] = (db[table] as unknown as { id: string }[]).filter((r) => r.id !== id)
      await set('demo:db', db)
    },
    async loadProfile() {
      const stored = await get<Profile>('demo:profile')
      const owner = { display_name: 'Juan Peláez', business_name: 'Peláez Nutrición Deportiva' }
      // Perfiles de demo guardados con el nombre anterior pasan al del titular
      if (stored?.display_name === 'Laura Méndez') return { ...stored, ...owner }
      return stored ?? { ...defaultProfile(DEMO_USER), ...owner, phone: '600000000' }
    },
    async saveProfile(p) {
      await set('demo:profile', p)
    },
    async uploadFile(path, file) {
      await set('file:' + path, file)
      const old = urls.get(path)
      if (old) URL.revokeObjectURL(old)
      urls.delete(path)
    },
    async fileUrl(path) {
      const hit = urls.get(path)
      if (hit) return hit
      const blob = await get<Blob>('file:' + path)
      if (!blob) throw new Error('Archivo no encontrado')
      const u = URL.createObjectURL(blob)
      urls.set(path, u)
      return u
    },
    async removeFile(path) {
      await del('file:' + path)
    },
  }
}

export const defaultProfile = (id: string): Profile => ({ id, display_name: '', business_name: '', phone: '', logo_path: null, stale_weeks: 6 })
