import { ALL_METRICS, GOAL_LABEL, METHOD_LABEL, type MetricGroup } from './metrics'
import { formulaById } from './formulas'
import { fmtDate, fmtNum, fmtSigned, fullName } from './format'
import { valueOf } from './selectors'
import type { Athlete, Measurement, Profile } from './types'
import { verdict } from '../components/metrics'

const CREAM = '#F5F3E7'
const INK = '#1A1A1A'
const BLUE = '#2D5FFF'
const GOOD = '#1A6B43'
const BAD = '#B42318'
const MUTED = '#5E5B4F'

async function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => res(i)
    i.onerror = rej
    i.src = url
  })
}

/** Dibuja una imagen recortada tipo "cover" y, si se pide, difumina la zona de la cara. */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, blurFace: boolean) {
  const r = Math.max(w / img.width, h / img.height)
  const sw = w / r
  const sh = h / r
  const sx = (img.width - sw) / 2
  const sy = (img.height - sh) / 2
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 20)
  ctx.clip()
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
  if (blurFace) {
    ctx.beginPath()
    ctx.ellipse(x + w / 2, y + h * 0.13, w * 0.22, h * 0.12, 0, 0, Math.PI * 2)
    ctx.clip()
    ctx.filter = 'blur(28px)'
    for (let k = 0; k < 3; k++) ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
    ctx.filter = 'none'
    ctx.fillStyle = 'rgba(245,243,231,0.35)'
    ctx.fill()
  }
  ctx.restore()
}

export interface ShareInput {
  athlete: Athlete
  a: Measurement
  b: Measurement
  photoA?: string // URL
  photoB?: string
  blurFace: boolean
  showName: boolean
  profile: Profile | null
  metrics: { group: MetricGroup; key: string }[]
}

/** Imagen 1080×1350 (4:5) para redes sociales. */
export async function shareImage(p: ShareInput): Promise<Blob> {
  await document.fonts.load('800 40px Manrope')
  await document.fonts.load('500 20px Manrope')
  const W = 1080
  const H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  ctx.fillStyle = CREAM
  ctx.fillRect(0, 0, W, H)

  const pad = 64
  ctx.fillStyle = INK
  ctx.font = '800 52px Manrope'
  ctx.fillText(p.showName ? p.athlete.first_name : 'Antes y después', pad, 112)
  ctx.font = '500 28px Manrope'
  ctx.fillStyle = MUTED
  const weeks = Math.round((new Date(p.b.measured_at).getTime() - new Date(p.a.measured_at).getTime()) / (7 * 86400000))
  ctx.fillText(`${weeks} semanas · ${GOAL_LABEL[p.athlete.goal]}`, pad, 156)

  const photoTop = 196
  const photoH = 700
  const gap = 24
  const pw = (W - pad * 2 - gap) / 2
  const imgs = await Promise.all([p.photoA, p.photoB].map((u) => (u ? loadImg(u).catch(() => null) : null)))
  ;[imgs[0], imgs[1]].forEach((img, i) => {
    const x = pad + i * (pw + gap)
    if (img) drawCover(ctx, img, x, photoTop, pw, photoH, p.blurFace)
    else {
      ctx.fillStyle = '#E4E0CC'
      ctx.beginPath()
      ctx.roundRect(x, photoTop, pw, photoH, 20)
      ctx.fill()
    }
    const label = `${i ? 'Después' : 'Antes'} · ${fmtDate(i ? p.b.measured_at : p.a.measured_at)}`
    ctx.font = '600 24px Manrope'
    const tw = ctx.measureText(label).width
    ctx.fillStyle = 'rgba(26,26,26,0.82)'
    ctx.beginPath()
    ctx.roundRect(x + 16, photoTop + 16, tw + 32, 44, 22)
    ctx.fill()
    ctx.fillStyle = CREAM
    ctx.fillText(label, x + 32, photoTop + 46)
  })

  // Cifras clave
  const top = photoTop + photoH + 56
  const colW = (W - pad * 2) / p.metrics.length
  p.metrics.forEach((m, i) => {
    const def = ALL_METRICS.find((d) => d.group === m.group && d.key === m.key)!
    const va = valueOf(p.a, m.group, m.key)
    const vb = valueOf(p.b, m.group, m.key)
    const x = pad + i * colW
    ctx.fillStyle = MUTED
    ctx.font = '600 26px Manrope'
    ctx.fillText(def.label, x, top)
    if (va == null || vb == null) return
    const diff = vb - va
    const v = verdict(m.group, m.key, p.athlete.goal, diff)
    ctx.fillStyle = v === 'mejor' ? GOOD : v === 'peor' ? BAD : INK
    ctx.font = '800 64px Manrope'
    const big = fmtSigned(diff, def.decimals)
    ctx.fillText(big, x, top + 76)
    const bigW = ctx.measureText(big).width
    ctx.font = '600 26px Manrope'
    ctx.fillText(def.unit, x + bigW + 8, top + 76)
    ctx.fillStyle = MUTED
    ctx.font = '500 24px Manrope'
    ctx.fillText(`${fmtNum(va, def.decimals)} → ${fmtNum(vb, def.decimals)} ${def.unit}`, x, top + 116)
  })

  // Pie de marca
  ctx.fillStyle = INK
  ctx.fillRect(0, H - 96, W, 96)
  ctx.fillStyle = CREAM
  ctx.font = '800 30px Manrope'
  ctx.fillText(p.profile?.business_name || 'Nutrición deportiva', pad, H - 38)
  ctx.fillStyle = '#7FA0FF'
  ctx.beginPath()
  ctx.arc(W - pad - 10, H - 48, 10, 0, Math.PI * 2)
  ctx.fill()

  return new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.92))
}

export interface ReportInput {
  athlete: Athlete
  a: Measurement
  b: Measurement
  profile: Profile | null
  logoUrl?: string | null
  photos?: { before?: string; after?: string }
}

/** Informe PDF A4 con la comparativa completa. */
export async function reportPdf(p: ReportInput): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = 210
  const M = 16
  let y = 18

  // Cabecera con logo o nombre del despacho
  if (p.logoUrl) {
    try {
      const img = await loadImg(p.logoUrl)
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      c.getContext('2d')!.drawImage(img, 0, 0)
      const h = 14
      const w = Math.min(50, (img.width / img.height) * h)
      doc.addImage(c.toDataURL('image/png'), 'PNG', M, y - 8, w, h)
    } catch {
      /* sin logo */
    }
  } else {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(INK)
    doc.text(p.profile?.business_name || 'Informe de composición corporal', M, y)
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(MUTED)
  doc.text(`Emitido el ${fmtDate(new Date().toISOString())}${p.profile?.display_name ? ' · ' + p.profile.display_name : ''}`, W - M, y, { align: 'right' })
  y += 12
  doc.setDrawColor(BLUE)
  doc.setLineWidth(0.8)
  doc.line(M, y, W - M, y)
  y += 10

  doc.setTextColor(INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text(fullName(p.athlete), M, y)
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(MUTED)
  doc.text(`${p.athlete.sport || ''} · Objetivo: ${GOAL_LABEL[p.athlete.goal]} · Comparativa del ${fmtDate(p.a.measured_at)} al ${fmtDate(p.b.measured_at)}`, M, y)
  y += 5
  const fA = p.a.formula !== 'manual' ? formulaById(p.a.formula)?.name : null
  const fB = p.b.formula !== 'manual' ? formulaById(p.b.formula)?.name : null
  const same = (x: string, z: string) => (x === z ? x : `${x} / ${z}`)
  const methodLine = `Método: ${same(METHOD_LABEL[p.a.method], METHOD_LABEL[p.b.method])}${fA || fB ? ` · Fórmula de % de grasa: ${same(fA ?? 'introducido a mano', fB ?? 'introducido a mano')}` : ''}`
  const lines = doc.splitTextToSize(methodLine, W - 2 * M) as string[]
  doc.text(lines, M, y)
  y += 4.5 * lines.length + 4

  // Fotos
  if (p.photos?.before && p.photos?.after) {
    const ph = 70
    const pw = 52
    for (const [i, u] of [p.photos.before, p.photos.after].entries()) {
      try {
        const img = await loadImg(u)
        const c = document.createElement('canvas')
        c.width = 600
        c.height = 800
        drawCover(c.getContext('2d')!, img, 0, 0, 600, 800, false)
        doc.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', M + i * (pw + 6), y, pw, ph)
        doc.setFontSize(8)
        doc.text(`${i ? 'Después' : 'Antes'} · ${fmtDate(i ? p.b.measured_at : p.a.measured_at)}`, M + i * (pw + 6), y + ph + 4)
      } catch {
        /* foto no disponible */
      }
    }
    y += ph + 10
  }

  // Tabla
  // x de inicio de la etiqueta y bordes derechos de cada columna numérica
  const R = [0, M + 104, M + 128, M + 162, W - M - 2]
  const header = () => {
    doc.setFillColor(INK)
    doc.rect(M, y - 5, W - 2 * M, 8, 'F')
    doc.setTextColor(CREAM)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    ;['Métrica', fmtDate(p.a.measured_at), fmtDate(p.b.measured_at), 'Diferencia', '% rel.'].forEach((t, i) => doc.text(t, i ? R[i] : M + 2, y, { align: i ? 'right' : 'left' }))
    y += 7
  }
  const groups: [MetricGroup, string][] = [
    ['composition', 'Composición'],
    ['girths', 'Perímetros'],
    ['skinfolds', 'Pliegues'],
  ]
  header()
  for (const [g, title] of groups) {
    const rows = ALL_METRICS.filter((d) => d.group === g && (valueOf(p.a, g, d.key) != null || valueOf(p.b, g, d.key) != null))
    if (!rows.length) continue
    if (y > 270) {
      doc.addPage()
      y = 20
      header()
    }
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(INK)
    doc.setFontSize(10)
    doc.text(title, M + 2, y + 1)
    y += 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    for (const d of rows) {
      if (y > 280) {
        doc.addPage()
        y = 20
        header()
      }
      const va = valueOf(p.a, g, d.key)
      const vb = valueOf(p.b, g, d.key)
      doc.setTextColor(INK)
      doc.text(`${d.label} (${d.unit})`, M + 2, y)
      doc.text(fmtNum(va, d.decimals), R[1], y, { align: 'right' })
      doc.text(fmtNum(vb, d.decimals), R[2], y, { align: 'right' })
      if (va != null && vb != null) {
        const diff = vb - va
        const v = verdict(g, d.key, p.athlete.goal, diff)
        doc.setTextColor(v === 'mejor' ? GOOD : v === 'peor' ? BAD : MUTED)
        const mark = v === 'mejor' ? ' (mejora)' : v === 'peor' ? ' (empeora)' : ''
        doc.text(fmtSigned(diff, d.decimals).replace('−', '-') + mark, R[3], y, { align: 'right' })
        doc.text(va ? fmtSigned((diff / va) * 100, 1).replace('−', '-') : '—', R[4], y, { align: 'right' })
      }
      doc.setDrawColor('#D9D5C0')
      doc.setLineWidth(0.2)
      doc.line(M, y + 2, W - M, y + 2)
      y += 6.5
    }
    y += 3
  }

  doc.setFontSize(7.5)
  doc.setTextColor(MUTED)
  doc.text('Documento confidencial con datos de salud. Tratado conforme al RGPD con el consentimiento del interesado.', M, 290)
  return doc.output('blob')
}

export function download(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = u
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 2000)
}
