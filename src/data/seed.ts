import { bodyFat, ageAt, round, withDerived } from '../lib/formulas'
import { toISODate } from '../lib/format'
import type { Appointment, Athlete, DB, Formula, Goal, Level, Measurement, Method, Note, Payment, Photo, Plan, PayMethod, Sex, PhotoView } from '../lib/types'
import { DEMO_USER } from './backend'

// Generador pseudoaleatorio determinista para que la demo sea siempre igual
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const between = (a: number, b: number) => a + rnd() * (b - a)
const pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)]
let n = 0
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`

const today = new Date()
const daysAgo = (d: number) => {
  const x = new Date(today)
  x.setDate(x.getDate() - d)
  return toISODate(x)
}

interface Spec {
  first: string
  last: string
  sex: Sex
  born: string
  sport: string
  level: Level
  goal: Goal
  weight: number
  height: number
  fat: number
  plan: [Plan['type'], number, PayMethod]
  measures: number // nº de mediciones
  lastDays: number // días desde la última medición
  pay: 'al_dia' | 'pendiente' | 'moroso'
  method: Method
  formula: Formula
  photos?: boolean
}

const SPECS: Spec[] = [
  { first: 'Lucía', last: 'Ferrer Soler', sex: 'mujer', born: '1996-04-12', sport: 'Triatlón', level: 'competicion', goal: 'rendimiento', weight: 61.5, height: 168, fat: 22, plan: ['mensual', 70, 'bizum'], measures: 7, lastDays: 9, pay: 'al_dia', method: 'plicometro', formula: 'yuhasz', photos: true },
  { first: 'Marcos', last: 'Ibáñez Ruiz', sex: 'hombre', born: '1991-09-03', sport: 'CrossFit', level: 'amateur', goal: 'perder_grasa', weight: 92.4, height: 180, fat: 24, plan: ['mensual', 65, 'transferencia'], measures: 6, lastDays: 15, pay: 'pendiente', method: 'plicometro', formula: 'jp3', photos: true },
  { first: 'Irene', last: 'Castaño Vidal', sex: 'mujer', born: '2001-01-27', sport: 'Halterofilia', level: 'competicion', goal: 'ganar_musculo', weight: 58.2, height: 160, fat: 21, plan: ['trimestral', 180, 'tarjeta'], measures: 5, lastDays: 22, pay: 'al_dia', method: 'inbody', formula: 'manual', photos: true },
  { first: 'Javier', last: 'Ortega Pons', sex: 'hombre', born: '1985-06-18', sport: 'Ciclismo', level: 'amateur', goal: 'perder_grasa', weight: 84.1, height: 176, fat: 21, plan: ['mensual', 65, 'efectivo'], measures: 6, lastDays: 58, pay: 'moroso', method: 'plicometro', formula: 'durnin' },
  { first: 'Nerea', last: 'Gallego Martín', sex: 'mujer', born: '1999-11-08', sport: 'Pádel', level: 'amateur', goal: 'recomposicion', weight: 64.0, height: 166, fat: 27, plan: ['bono', 200, 'bizum'], measures: 4, lastDays: 30, pay: 'al_dia', method: 'bioimpedancia', formula: 'manual' },
  { first: 'Adrián', last: 'Romero Cano', sex: 'hombre', born: '2003-03-30', sport: 'Fútbol', level: 'competicion', goal: 'rendimiento', weight: 73.6, height: 178, fat: 12, plan: ['mensual', 70, 'bizum'], measures: 6, lastDays: 5, pay: 'pendiente', method: 'plicometro', formula: 'yuhasz' },
  { first: 'Sara', last: 'Molina Prieto', sex: 'mujer', born: '1993-07-21', sport: 'Running', level: 'amateur', goal: 'perder_grasa', weight: 70.8, height: 170, fat: 30, plan: ['mensual', 60, 'transferencia'], measures: 5, lastDays: 49, pay: 'moroso', method: 'plicometro', formula: 'jp3' },
  { first: 'Diego', last: 'Herrero Lozano', sex: 'hombre', born: '1998-12-02', sport: 'Culturismo', level: 'competicion', goal: 'ganar_musculo', weight: 81.0, height: 175, fat: 14, plan: ['mensual', 80, 'tarjeta'], measures: 7, lastDays: 12, pay: 'al_dia', method: 'plicometro', formula: 'jp7', photos: true },
  { first: 'Paula', last: 'Navarro Gil', sex: 'mujer', born: '2005-05-14', sport: 'Natación', level: 'elite', goal: 'rendimiento', weight: 59.4, height: 172, fat: 17, plan: ['sesion', 45, 'efectivo'], measures: 3, lastDays: 70, pay: 'al_dia', method: 'dexa', formula: 'manual' },
  { first: 'Hugo', last: 'Sanz Calvo', sex: 'hombre', born: '1979-02-25', sport: 'Trail running', level: 'amateur', goal: 'mantener', weight: 71.2, height: 172, fat: 16, plan: ['mensual', 60, 'bizum'], measures: 4, lastDays: 27, pay: 'al_dia', method: 'bioimpedancia', formula: 'manual' },
]

/** Reparte el % de grasa objetivo en pliegues plausibles. */
function skinfoldsFor(fat: number, sex: Sex) {
  const k = fat / (sex === 'hombre' ? 15 : 22)
  const base = sex === 'hombre'
    ? { triceps: 9, subscapular: 11, biceps: 5, iliac_crest: 14, supraspinale: 9, abdominal: 17, thigh: 12, calf: 7, pectoral: 8, midaxillary: 10 }
    : { triceps: 16, subscapular: 13, biceps: 8, iliac_crest: 16, supraspinale: 12, abdominal: 19, thigh: 22, calf: 13, pectoral: 9, midaxillary: 11 }
  return Object.fromEntries(Object.entries(base).map(([key, v]) => [key, round(v * k * between(0.93, 1.07), 1)]))
}

function silhouetteSvg(view: PhotoView, w: number, sh: number, tone: string) {
  const L = 200 - w
  const R = 200 + w
  let body: string
  if (view === 'lateral') {
    const d = w * 0.8
    body = `<path d="M182 158 Q214 154 222 186 Q230 236 ${200 + d * 0.55} 296 Q${206 + d * 0.6} 334 216 366 L178 366 Q168 332 174 298 Q166 232 172 190 Q170 164 182 158Z"/>
<path d="M180 360 L216 360 L210 528 L184 528Z"/>
<line x1="198" y1="176" x2="204" y2="330" stroke="${tone}" stroke-width="22" stroke-linecap="round"/>`
  } else {
    body = `<path d="M${200 - sh} 180 Q${200 - sh} 158 ${200 - sh + 22} 156 L${200 + sh - 22} 156 Q${200 + sh} 158 ${200 + sh} 180 L${R} 300 Q${R + 18} 334 ${R + 12} 366 L${L - 12} 366 Q${L - 18} 334 ${L} 300Z"/>
<path d="M${L - 12} 360 L197 360 L190 528 L${L + 2} 528Z"/><path d="M${R + 12} 360 L203 360 L210 528 L${R - 2} 528Z"/>
<line x1="${200 - sh + 6}" y1="176" x2="${200 - sh - 20}" y2="336" stroke="${tone}" stroke-width="22" stroke-linecap="round"/>
<line x1="${200 + sh - 6}" y1="176" x2="${200 + sh + 20}" y2="336" stroke="${tone}" stroke-width="22" stroke-linecap="round"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="800" height="1200">
<rect width="400" height="600" fill="#E8E4D3"/><rect y="526" width="400" height="74" fill="#D3CDB5"/>
<line x1="200" y1="0" x2="200" y2="600" stroke="#CFC9B0" stroke-dasharray="4 6"/>
<g fill="${tone}"><ellipse cx="200" cy="104" rx="30" ry="36"/><rect x="188" y="132" width="24" height="28" rx="8"/>${body}</g>
<text x="16" y="586" font-family="sans-serif" font-size="13" fill="#6b6858">Foto de ejemplo, ${view}</text></svg>`
}

export async function buildSeed(): Promise<{ db: DB; files: [string, Blob][] }> {
  seed = 7
  n = 0
  const db: DB = { athletes: [], measurements: [], photos: [], plans: [], payments: [], appointments: [], notes: [] }
  const files: [string, Blob][] = []
  const o = DEMO_USER

  SPECS.forEach((s, ai) => {
    const athlete: Athlete = {
      id: id(),
      owner_id: o,
      first_name: s.first,
      last_name: s.last,
      photo_path: null,
      birth_date: s.born,
      sex: s.sex,
      phone: '6' + String(10000000 + ai * 1234567).slice(0, 8),
      email: `${s.first.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}@ejemplo.com`,
      sport: s.sport,
      level: s.level,
      goal: s.goal,
      injuries: ai % 3 === 0 ? 'Tendinopatía rotuliana derecha (2024), sin dolor actual.' : '',
      allergies: ai % 4 === 1 ? 'Intolerancia a la lactosa.' : ai === 6 ? 'Alergia a frutos secos.' : '',
      private_notes: ai === 1 ? 'Le cuesta cenar fuera de casa entre semana. Prefiere planes con poca cocina.' : '',
      consent_at: daysAgo(s.measures * 28 + s.lastDays + 2),
      consent_doc_path: null,
      active: ai !== 9 || true,
      created_at: daysAgo(s.measures * 28 + s.lastDays + 2) + 'T10:00:00Z',
    }
    db.athletes.push(athlete)

    // Tendencia por objetivo (cambio total a lo largo del historial)
    const trend = {
      perder_grasa: { w: -0.09, f: -0.28, m: 0.01 },
      ganar_musculo: { w: 0.05, f: -0.05, m: 0.07 },
      recomposicion: { w: -0.02, f: -0.16, m: 0.04 },
      mantener: { w: 0.0, f: -0.02, m: 0.0 },
      rendimiento: { w: -0.02, f: -0.12, m: 0.02 },
    }[s.goal]

    for (let i = 0; i < s.measures; i++) {
      const t = s.measures === 1 ? 1 : i / (s.measures - 1)
      const noise = () => between(-0.008, 0.008)
      const date = daysAgo(s.lastDays + (s.measures - 1 - i) * 28 + Math.round(between(-3, 3)))
      const weight = round(s.weight * (1 + trend.w * t + noise()), 1)
      const fatTarget = s.fat * (1 + trend.f * t + noise() * 3)
      const muscleBase = s.weight * (1 - s.fat / 100) * (s.sex === 'hombre' ? 0.56 : 0.52)
      const muscle = round(muscleBase * (1 + trend.m * t + noise()), 1)
      const sf = skinfoldsFor(fatTarget, s.sex)
      const age = ageAt(s.born, date)
      let fat_pct = round(fatTarget, 1)
      if (s.formula !== 'manual') fat_pct = bodyFat(s.formula, sf, s.sex, age).fat_pct ?? fat_pct
      const waist = round((s.sex === 'hombre' ? 0.46 : 0.42) * s.height * (1 + trend.f * t * 0.25 + noise()), 1)
      const m: Measurement = {
        id: id(),
        owner_id: o,
        athlete_id: athlete.id,
        measured_at: date,
        method: s.method,
        formula: s.formula,
        composition: withDerived({
          weight,
          height: s.height,
          fat_pct,
          muscle_mass: muscle,
          water_pct: round(s.sex === 'hombre' ? 58 - fat_pct * 0.25 : 54 - fat_pct * 0.22, 1),
          visceral_fat: Math.max(1, Math.round(fatTarget / 4 - (s.sex === 'mujer' ? 2 : 0))),
          metabolic_age: Math.max(16, Math.round(age + (fatTarget - (s.sex === 'hombre' ? 16 : 24)) * 0.8)),
          bmr: Math.round(370 + 21.6 * weight * (1 - fat_pct / 100)),
        }),
        girths: {
          neck: round(s.sex === 'hombre' ? 39 : 32.5, 1),
          shoulders: round((s.sex === 'hombre' ? 0.66 : 0.6) * s.height * (1 + trend.m * t * 0.3), 1),
          chest: round((s.sex === 'hombre' ? 0.56 : 0.53) * s.height, 1),
          arm_relaxed: round((s.sex === 'hombre' ? 31 : 27) * (1 + trend.m * t * 0.6 + noise()), 1),
          arm_flexed: round((s.sex === 'hombre' ? 34.5 : 29) * (1 + trend.m * t * 0.7 + noise()), 1),
          forearm: round(s.sex === 'hombre' ? 28 : 24, 1),
          waist,
          abdomen: round(waist * 1.06, 1),
          hip: round((s.sex === 'hombre' ? 0.56 : 0.6) * s.height * (1 + trend.w * t * 0.4), 1),
          thigh: round((s.sex === 'hombre' ? 56 : 55) * (1 + trend.w * t * 0.3 + noise()), 1),
          calf: round(s.sex === 'hombre' ? 37.5 : 35, 1),
        },
        skinfolds: s.method === 'plicometro' ? sf : {},
        notes: i === s.measures - 1 ? 'Medición en ayunas, 8:30 h.' : '',
        created_at: date + 'T09:00:00Z',
      }
      db.measurements.push(m)

      if (s.photos && (i === 0 || i === s.measures - 1 || i === Math.floor(s.measures / 2))) {
        const tone = ['#A9805F', '#C59C7A', '#8C6449', '#B98E6B'][ai % 4]
        for (const view of ['frontal', 'lateral', 'espalda'] as PhotoView[]) {
          const path = `atletas/${athlete.id}/fotos/${date}-${view}.svg`
          const waistW = 26 + (fatTarget - 10) * 1.1
          files.push([path, new Blob([silhouetteSvg(view, waistW, (s.sex === 'hombre' ? 64 : 54) + trend.m * t * 60, tone)], { type: 'image/svg+xml' })])
          const ph: Photo = { id: id(), owner_id: o, athlete_id: athlete.id, taken_at: date, view, path, created_at: date + 'T09:10:00Z' }
          db.photos.push(ph)
        }
      }
    }

    // Plan y pagos de los últimos 4 meses
    const [type, amount, method] = s.plan
    const plan: Plan = {
      id: id(),
      owner_id: o,
      athlete_id: athlete.id,
      type,
      amount,
      billing_day: [1, 5, 10, 15][ai % 4],
      method,
      sessions_total: type === 'bono' ? 5 : null,
      active: true,
      start_date: athlete.created_at.slice(0, 10),
    }
    db.plans.push(plan)
    const months = type === 'trimestral' ? [0, 3] : type === 'bono' ? [0, 2] : [0, 1, 2, 3]
    months.forEach((mAgo) => {
      const due = new Date(today.getFullYear(), today.getMonth() - mAgo, plan.billing_day)
      const dueISO = toISODate(due)
      let status: Payment['status'] = 'pagado'
      if (mAgo === 0 && s.pay !== 'al_dia') status = due > today ? 'pendiente' : s.pay === 'moroso' ? 'vencido' : 'pendiente'
      if (mAgo === 0 && s.pay === 'al_dia' && due > today) status = 'pendiente'
      if (mAgo === 1 && s.pay === 'moroso') status = 'vencido'
      if (mAgo === 2 && s.pay === 'moroso' && ai === 3) status = 'vencido'
      const p: Payment = {
        id: id(),
        owner_id: o,
        athlete_id: athlete.id,
        plan_id: plan.id,
        concept: type === 'sesion' ? 'Sesión de seguimiento' : `${{ mensual: 'Cuota mensual', trimestral: 'Cuota trimestral', bono: 'Bono 5 sesiones', sesion: 'Sesión' }[type]} · ${due.toLocaleDateString('es-ES', { month: 'long' })}`,
        amount,
        due_date: dueISO,
        paid_at: status === 'pagado' ? toISODate(new Date(due.getTime() + between(0, 4) * 86400000)) : null,
        method,
        status,
      }
      db.payments.push(p)
    })

    // Notas
    if (ai < 4) {
      const note: Note = { id: id(), owner_id: o, athlete_id: athlete.id, body: pick(['Buena adherencia esta semana. Ajustar hidratos el día de tirada larga.', 'Refiere hambre por la tarde: añadir merienda con proteína.', 'Competición en 6 semanas. Revisar estrategia de carga de hidratos.', 'Duerme mal: revisar cafeína después de las 16 h.']), created_at: daysAgo(s.lastDays) + 'T10:00:00Z' }
      db.notes.push(note)
    }
  })

  // Agenda: citas de hoy, esta semana y la próxima
  const slots: [number, number, number, Appointment['type']][] = [
    [0, 9, 0, 'medicion'], [0, 10, 0, 'seguimiento'], [0, 12, 30, 'medicion'], [0, 17, 0, 'seguimiento'], [0, 18, 30, 'medicion'],
    [1, 9, 30, 'seguimiento'], [1, 16, 0, 'medicion'], [2, 11, 0, 'medicion'], [3, 18, 0, 'seguimiento'], [4, 10, 0, 'medicion'],
    [7, 9, 0, 'seguimiento'], [8, 17, 30, 'medicion'], [-1, 10, 0, 'medicion'], [-2, 18, 0, 'seguimiento'], [12, 10, 0, 'medicion'], [16, 9, 30, 'seguimiento'],
  ]
  // Las citas de hoy se colocan alrededor de la hora actual para que la demo siempre tenga citas pendientes
  const base = Math.min(Math.max(today.getHours(), 11), 17)
  const todayHours = [base - 3, base - 1, base + 1, base + 2, base + 3.5]
  let k = 0
  slots.forEach(([d, h0, m0, type], i) => {
    let h = h0
    let m = m0
    if (d === 0) {
      const t = todayHours[k++]
      h = Math.floor(t)
      m = t % 1 ? 30 : 0
    }
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d, h, m)
    db.appointments.push({
      id: id(),
      owner_id: o,
      athlete_id: db.athletes[(i * 3) % db.athletes.length].id,
      starts_at: dt.toISOString(),
      duration_min: type === 'medicion' ? 45 : 30,
      type,
      notes: '',
      done: d < 0,
    })
  })

  return { db, files }
}
