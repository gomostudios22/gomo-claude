import type { Formula, Measurement, Sex, SkinfoldKey, Values } from './types'
import { ALL_METRICS, type MetricGroup } from './metrics'

/** Ecuación de Siri (1961): densidad corporal → % de grasa. */
export const siri = (density: number) => 495 / density - 450

export interface FormulaDef {
  id: Exclude<Formula, 'manual'>
  name: string
  short: string
  sites: (sex: Sex) => SkinfoldKey[]
  reference: string
}

export const FORMULAS: FormulaDef[] = [
  {
    id: 'jp3',
    name: 'Jackson-Pollock 3 pliegues',
    short: 'JP3',
    sites: (sex) => (sex === 'hombre' ? ['pectoral', 'abdominal', 'thigh'] : ['triceps', 'iliac_crest', 'thigh']),
    reference: 'Jackson y Pollock (1978), Jackson, Pollock y Ward (1980) + Siri',
  },
  {
    id: 'jp7',
    name: 'Jackson-Pollock 7 pliegues',
    short: 'JP7',
    sites: () => ['pectoral', 'midaxillary', 'triceps', 'subscapular', 'abdominal', 'iliac_crest', 'thigh'],
    reference: 'Jackson y Pollock (1978), Jackson, Pollock y Ward (1980) + Siri',
  },
  {
    id: 'durnin',
    name: 'Durnin-Womersley 4 pliegues',
    short: 'D-W',
    sites: () => ['biceps', 'triceps', 'subscapular', 'iliac_crest'],
    reference: 'Durnin y Womersley (1974) + Siri',
  },
  {
    id: 'yuhasz',
    name: 'Yuhasz 6 pliegues (modificada por Carter)',
    short: 'Yuhasz',
    sites: () => ['triceps', 'subscapular', 'supraspinale', 'abdominal', 'thigh', 'calf'],
    reference: 'Yuhasz (1974), modificada por Carter (1982)',
  },
]

export const formulaById = (id: Formula) => FORMULAS.find((f) => f.id === id)

// Durnin-Womersley: densidad = c − m·log10(Σ4)
const DW: Record<Sex, [maxAge: number, c: number, m: number][]> = {
  hombre: [
    [19, 1.162, 0.063],
    [29, 1.1631, 0.0632],
    [39, 1.1422, 0.0544],
    [49, 1.162, 0.07],
    [Infinity, 1.1715, 0.0779],
  ],
  mujer: [
    [19, 1.1549, 0.0678],
    [29, 1.1599, 0.0717],
    [39, 1.1423, 0.0632],
    [49, 1.1333, 0.0612],
    [Infinity, 1.1339, 0.0645],
  ],
}

export interface FatResult {
  fat_pct: number | null
  sum: number | null
  missing: SkinfoldKey[]
}

/** Calcula el % de grasa con la fórmula elegida. Devuelve los pliegues que faltan. */
export function bodyFat(formula: Formula, sf: Values<SkinfoldKey>, sex: Sex, age: number): FatResult {
  const def = formulaById(formula)
  if (!def) return { fat_pct: null, sum: null, missing: [] }
  const sites = def.sites(sex)
  const missing = sites.filter((k) => sf[k] == null || Number.isNaN(sf[k]))
  if (missing.length) return { fat_pct: null, sum: null, missing }
  const S = sites.reduce((a, k) => a + (sf[k] as number), 0)
  let pct: number
  switch (def.id) {
    case 'jp3': {
      const d =
        sex === 'hombre'
          ? 1.10938 - 0.0008267 * S + 0.0000016 * S * S - 0.0002574 * age
          : 1.0994921 - 0.0009929 * S + 0.0000023 * S * S - 0.0001392 * age
      pct = siri(d)
      break
    }
    case 'jp7': {
      const d =
        sex === 'hombre'
          ? 1.112 - 0.00043499 * S + 0.00000055 * S * S - 0.00028826 * age
          : 1.097 - 0.00046971 * S + 0.00000056 * S * S - 0.00012828 * age
      pct = siri(d)
      break
    }
    case 'durnin': {
      const row = DW[sex].find((r) => age <= r[0])!
      pct = siri(row[1] - row[2] * Math.log10(S))
      break
    }
    case 'yuhasz':
      pct = sex === 'hombre' ? 0.1051 * S + 2.585 : 0.1548 * S + 3.58
      break
  }
  return { fat_pct: round(pct, 1), sum: round(S, 1), missing: [] }
}

export const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d

export function ageAt(birth: string, at: string = new Date().toISOString().slice(0, 10)) {
  const b = new Date(birth)
  const a = new Date(at)
  let age = a.getFullYear() - b.getFullYear()
  const m = a.getMonth() - b.getMonth()
  if (m < 0 || (m === 0 && a.getDate() < b.getDate())) age--
  return age
}

/** Rellena IMC, masa grasa y masa magra a partir de peso, altura y % de grasa. */
export function withDerived(m: Measurement['composition']): Measurement['composition'] {
  const out = { ...m }
  const { weight, height, fat_pct } = m
  out.bmi = weight && height ? round(weight / (height / 100) ** 2, 1) : null
  out.fat_mass = weight && fat_pct != null ? round((weight * fat_pct) / 100, 1) : null
  out.lean_mass = weight && out.fat_mass != null ? round(weight - out.fat_mass, 1) : null
  return out
}

/** Devuelve un mensaje si el valor es imposible para esa métrica, o null si es válido. */
export function validate(group: MetricGroup, key: string, value: number | null | undefined): string | null {
  if (value == null || Number.isNaN(value)) return null
  const def = ALL_METRICS.find((m) => m.group === group && m.key === key)
  if (!def) return null
  if (value < def.min || value > def.max)
    return `${def.label}: ${fmtN(value)} ${def.unit} no es un valor posible. Revisa entre ${fmtN(def.min)} y ${fmtN(def.max)} ${def.unit}.`
  return null
}

/** Comprobaciones entre campos (coherencia de la medición). */
export function crossValidate(m: Pick<Measurement, 'composition' | 'girths'>): string[] {
  const out: string[] = []
  const c = m.composition
  if (c.muscle_mass && c.weight && c.muscle_mass >= c.weight) out.push('La masa muscular no puede ser igual o mayor que el peso.')
  const gi = m.girths
  if (gi.arm_flexed && gi.arm_relaxed && gi.arm_flexed < gi.arm_relaxed - 0.5)
    out.push('El brazo contraído mide menos que el relajado. Comprueba que no estén intercambiados.')
  return out
}

const fmtN = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })
