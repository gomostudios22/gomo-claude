/** Diferencias entre la app normal y la vista previa dentro del visor de artefactos de Claude. */
export const IS_ARTIFACT = import.meta.env.VITE_ARTIFACT === '1'

interface DownloadsNS {
  save(r: { filename: string; data: Blob | string }): Promise<{ status: string }>
}
type ClaudeWin = { claude?: { use(name: string): Promise<unknown> } }

let downloads: Promise<DownloadsNS | null> | null = null
function getDownloads() {
  const c = (window as unknown as ClaudeWin).claude
  if (!c) return Promise.resolve(null)
  downloads ??= c.use('downloads').then((d) => (d as DownloadsNS) ?? null).catch(() => null)
  return downloads
}

/**
 * Guarda un archivo generado. En el visor usa la capacidad `downloads`
 * (el usuario confirma); fuera de él, una descarga normal del navegador.
 * Devuelve false si no se guardó, con el motivo en `reason`.
 */
export async function saveFile(blob: Blob, filename: string): Promise<{ ok: boolean; reason?: string }> {
  if (IS_ARTIFACT) {
    const d = await getDownloads()
    if (!d) return { ok: false, reason: 'Las descargas no están disponibles en esta vista. Abre la app instalada para guardar archivos.' }
    try {
      await d.save({ filename, data: blob })
      return { ok: true }
    } catch (e) {
      const code = (e as { code?: string })?.code
      if (code === 'declined') return { ok: false, reason: 'Descarga cancelada.' }
      return { ok: false, reason: 'No se pudo guardar el archivo en esta vista.' }
    }
  }
  const u = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = u
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 2000)
  return { ok: true }
}

/** Almacén clave-valor: IndexedDB si existe; si no (p. ej. marco aislado), memoria. */
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval'
const mem = new Map<string, unknown>()
let idbOk: boolean | null = null
async function useIdb() {
  if (idbOk !== null) return idbOk
  try {
    await idbSet('__test', 1)
    idbOk = (await idbGet('__test')) === 1
  } catch {
    idbOk = false
  }
  return idbOk
}
export const kv = {
  async get<T>(k: string): Promise<T | undefined> {
    return (await useIdb()) ? idbGet<T>(k) : (mem.get(k) as T | undefined)
  },
  async set(k: string, v: unknown) {
    if (await useIdb()) await idbSet(k, v)
    else mem.set(k, v)
  },
  async del(k: string) {
    if (await useIdb()) await idbDel(k)
    else mem.delete(k)
  },
}

/** localStorage seguro: en un marco aislado puede no existir o lanzar. */
const memLS = new Map<string, string>()
export const ls = {
  getItem(k: string): string | null {
    try {
      return window.localStorage.getItem(k)
    } catch {
      return memLS.get(k) ?? null
    }
  },
  setItem(k: string, v: string) {
    try {
      window.localStorage.setItem(k, v)
    } catch {
      memLS.set(k, v)
    }
  },
  removeItem(k: string) {
    try {
      window.localStorage.removeItem(k)
    } catch {
      memLS.delete(k)
    }
  },
}
