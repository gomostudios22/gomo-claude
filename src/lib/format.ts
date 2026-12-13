const nf = (d: number) => new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
export const fmtNum = (n: number | null | undefined, d = 1) => (n == null || Number.isNaN(n) ? '—' : nf(d).format(n))
export const fmtEur = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n)
export const fmtSigned = (n: number, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '±') + nf(d).format(Math.abs(n))

const parse = (iso: string) => (iso.length === 10 ? new Date(iso + 'T12:00:00') : new Date(iso))
export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  parse(iso).toLocaleDateString('es-ES', opts)
export const fmtDateShort = (iso: string) => parse(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
export const fmtTime = (iso: string) => parse(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
export const fmtWeekday = (iso: string) => parse(iso).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
export const fmtMonth = (d: Date) => d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })

export const todayISO = () => toISODate(new Date())
export const toISODate = (d: Date) => {
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000)

export function relativeDays(iso: string) {
  const d = daysBetween(iso, todayISO())
  if (d === 0) return 'hoy'
  if (d === 1) return 'ayer'
  if (d === -1) return 'mañana'
  if (d < 0) return `dentro de ${-d} días`
  if (d < 14) return `hace ${d} días`
  if (d < 60) return `hace ${Math.round(d / 7)} semanas`
  return `hace ${Math.round(d / 30)} meses`
}

export const fullName = (a: { first_name: string; last_name: string }) => `${a.first_name} ${a.last_name}`.trim()
export const initials = (a: { first_name: string; last_name: string }) => (a.first_name[0] ?? '') + (a.last_name[0] ?? '')

/** Teléfono español → formato internacional para wa.me */
export function waLink(phone: string, text: string) {
  let p = phone.replace(/[^\d+]/g, '')
  if (p.startsWith('+')) p = p.slice(1)
  else if (p.startsWith('00')) p = p.slice(2)
  else if (p.length === 9) p = '34' + p
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`
}

export const uid = () => crypto.randomUUID()
