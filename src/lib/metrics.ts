import type { CompositionKey, GirthKey, Goal, SkinfoldKey } from './types'

export type MetricGroup = 'composition' | 'girths' | 'skinfolds'

export interface MetricDef {
  key: string
  group: MetricGroup
  label: string
  unit: string
  min: number
  max: number
  decimals: number
  /** true si el valor se calcula y no se introduce */
  derived?: boolean
  hint?: string
}

const c = (key: CompositionKey, label: string, unit: string, min: number, max: number, decimals = 1, extra: Partial<MetricDef> = {}): MetricDef => ({
  key,
  group: 'composition',
  label,
  unit,
  min,
  max,
  decimals,
  ...extra,
})
const g = (key: GirthKey, label: string, min: number, max: number): MetricDef => ({ key, group: 'girths', label, unit: 'cm', min, max, decimals: 1 })
const s = (key: SkinfoldKey, label: string, hint?: string): MetricDef => ({ key, group: 'skinfolds', label, unit: 'mm', min: 2, max: 60, decimals: 1, hint })

export const COMPOSITION: MetricDef[] = [
  c('weight', 'Peso', 'kg', 25, 250),
  c('height', 'Altura', 'cm', 100, 230),
  c('bmi', 'IMC', 'kg/m²', 10, 60, 1, { derived: true }),
  c('fat_pct', 'Grasa corporal', '%', 2, 60),
  c('fat_mass', 'Masa grasa', 'kg', 1, 150, 1, { derived: true }),
  c('muscle_mass', 'Masa muscular', 'kg', 10, 120),
  c('lean_mass', 'Masa magra', 'kg', 15, 150, 1, { derived: true }),
  c('water_pct', 'Agua corporal', '%', 30, 80),
  c('visceral_fat', 'Grasa visceral', 'nivel', 1, 30, 0),
  c('metabolic_age', 'Edad metabólica', 'años', 10, 100, 0),
  c('bmr', 'Metabolismo basal', 'kcal', 800, 5000, 0),
]

export const GIRTHS: MetricDef[] = [
  g('neck', 'Cuello', 20, 70),
  g('shoulders', 'Hombros', 70, 170),
  g('chest', 'Pecho', 60, 160),
  g('arm_relaxed', 'Brazo relajado', 15, 60),
  g('arm_flexed', 'Brazo contraído', 15, 65),
  g('forearm', 'Antebrazo', 15, 50),
  g('waist', 'Cintura', 45, 160),
  g('abdomen', 'Abdomen', 45, 170),
  g('hip', 'Cadera', 60, 170),
  g('thigh', 'Muslo', 30, 95),
  g('calf', 'Gemelo', 20, 60),
]

export const SKINFOLDS: MetricDef[] = [
  s('triceps', 'Tríceps'),
  s('subscapular', 'Subescapular'),
  s('biceps', 'Bíceps'),
  s('iliac_crest', 'Cresta ilíaca'),
  s('supraspinale', 'Supraespinal'),
  s('abdominal', 'Abdominal'),
  s('thigh', 'Muslo'),
  s('calf', 'Gemelo'),
  s('pectoral', 'Pectoral', 'Solo para Jackson-Pollock'),
  s('midaxillary', 'Axilar medio', 'Solo para Jackson-Pollock 7'),
]

export const ALL_METRICS: MetricDef[] = [...COMPOSITION, ...GIRTHS, ...SKINFOLDS]
export const metricByKey = (group: MetricGroup, key: string) => ALL_METRICS.find((m) => m.group === group && m.key === key)

/**
 * Dirección deseable de cada métrica según el objetivo del atleta.
 *  1 = subir es bueno, -1 = bajar es bueno, 0 = neutro (se muestra sin juicio).
 */
export function desiredDirection(group: MetricGroup, key: string, goal: Goal): -1 | 0 | 1 {
  if (group === 'skinfolds') return goal === 'ganar_musculo' ? 0 : -1
  if (group === 'girths') {
    if (['waist', 'abdomen'].includes(key)) return goal === 'ganar_musculo' ? 0 : -1
    if (key === 'hip') return goal === 'perder_grasa' || goal === 'recomposicion' ? -1 : 0
    if (['arm_flexed', 'arm_relaxed', 'shoulders', 'chest', 'thigh', 'calf', 'forearm'].includes(key))
      return goal === 'ganar_musculo' || goal === 'recomposicion' ? 1 : 0
    return 0
  }
  switch (key) {
    case 'fat_pct':
    case 'fat_mass':
    case 'visceral_fat':
    case 'metabolic_age':
      return goal === 'ganar_musculo' && key !== 'visceral_fat' ? 0 : -1
    case 'muscle_mass':
    case 'lean_mass':
      return goal === 'mantener' ? 0 : 1
    case 'weight':
    case 'bmi':
      return goal === 'perder_grasa' ? -1 : goal === 'ganar_musculo' ? 1 : 0
    case 'water_pct':
      return 1
    default:
      return 0
  }
}

/** Métricas que se muestran en el resumen del atleta, por objetivo. */
export function headlineMetrics(goal: Goal): { group: MetricGroup; key: string }[] {
  const base = [
    { group: 'composition' as const, key: 'weight' },
    { group: 'composition' as const, key: 'fat_pct' },
    { group: 'composition' as const, key: 'muscle_mass' },
    { group: 'girths' as const, key: 'waist' },
  ]
  if (goal === 'ganar_musculo') base[3] = { group: 'girths', key: 'arm_flexed' }
  return base
}

export const GOAL_LABEL: Record<Goal, string> = {
  perder_grasa: 'Perder grasa',
  ganar_musculo: 'Ganar músculo',
  recomposicion: 'Recomposición',
  mantener: 'Mantener',
  rendimiento: 'Rendimiento',
}
export const LEVEL_LABEL = { iniciacion: 'Iniciación', amateur: 'Amateur', competicion: 'Competición', elite: 'Élite' } as const
export const METHOD_LABEL = {
  bioimpedancia: 'Bioimpedancia',
  plicometro: 'Plicómetro',
  dexa: 'DEXA',
  inbody: 'InBody',
  cinta: 'Cinta métrica',
  otro: 'Otro',
} as const
export const PLAN_LABEL = { mensual: 'Mensual', trimestral: 'Trimestral', sesion: 'Por sesión', bono: 'Bono' } as const
export const PAY_METHOD_LABEL = { efectivo: 'Efectivo', bizum: 'Bizum', transferencia: 'Transferencia', tarjeta: 'Tarjeta' } as const
export const VIEW_LABEL = { frontal: 'Frontal', lateral: 'Lateral', espalda: 'Espalda' } as const
