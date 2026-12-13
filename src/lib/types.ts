export type Sex = 'hombre' | 'mujer'
export type Goal = 'perder_grasa' | 'ganar_musculo' | 'recomposicion' | 'mantener' | 'rendimiento'
export type Level = 'iniciacion' | 'amateur' | 'competicion' | 'elite'
export type Method = 'bioimpedancia' | 'plicometro' | 'dexa' | 'inbody' | 'cinta' | 'otro'
export type Formula = 'jp3' | 'jp7' | 'durnin' | 'yuhasz' | 'manual'
export type PhotoView = 'frontal' | 'lateral' | 'espalda'
export type PlanType = 'mensual' | 'trimestral' | 'sesion' | 'bono'
export type PayMethod = 'efectivo' | 'bizum' | 'transferencia' | 'tarjeta'
export type PayStatus = 'pagado' | 'pendiente' | 'vencido'
export type ApptType = 'medicion' | 'seguimiento'

export interface Athlete {
  id: string
  owner_id: string
  first_name: string
  last_name: string
  photo_path: string | null
  birth_date: string // YYYY-MM-DD
  sex: Sex
  phone: string
  email: string
  sport: string
  level: Level
  goal: Goal
  injuries: string
  allergies: string
  private_notes: string
  consent_at: string | null // fecha del consentimiento RGPD firmado
  consent_doc_path: string | null
  active: boolean
  created_at: string
}

export const COMPOSITION_KEYS = [
  'weight',
  'height',
  'bmi',
  'fat_pct',
  'fat_mass',
  'muscle_mass',
  'lean_mass',
  'water_pct',
  'visceral_fat',
  'metabolic_age',
  'bmr',
] as const
export const GIRTH_KEYS = [
  'neck',
  'shoulders',
  'chest',
  'arm_relaxed',
  'arm_flexed',
  'forearm',
  'waist',
  'abdomen',
  'hip',
  'thigh',
  'calf',
] as const
export const SKINFOLD_KEYS = [
  'triceps',
  'subscapular',
  'biceps',
  'iliac_crest',
  'supraspinale',
  'abdominal',
  'thigh',
  'calf',
  'pectoral',
  'midaxillary',
] as const

export type CompositionKey = (typeof COMPOSITION_KEYS)[number]
export type GirthKey = (typeof GIRTH_KEYS)[number]
export type SkinfoldKey = (typeof SKINFOLD_KEYS)[number]

export type Values<K extends string> = Partial<Record<K, number | null>>

export interface Measurement {
  id: string
  owner_id: string
  athlete_id: string
  measured_at: string // YYYY-MM-DD
  method: Method
  formula: Formula
  composition: Values<CompositionKey>
  girths: Values<GirthKey>
  skinfolds: Values<SkinfoldKey>
  notes: string
  created_at: string
}

export interface Photo {
  id: string
  owner_id: string
  athlete_id: string
  taken_at: string
  view: PhotoView
  path: string
  created_at: string
}

export interface Plan {
  id: string
  owner_id: string
  athlete_id: string
  type: PlanType
  amount: number
  billing_day: number
  method: PayMethod
  sessions_total: number | null // bonos
  active: boolean
  start_date: string
}

export interface Payment {
  id: string
  owner_id: string
  athlete_id: string
  plan_id: string | null
  concept: string
  amount: number
  due_date: string
  paid_at: string | null
  method: PayMethod
  status: PayStatus
}

export interface Appointment {
  id: string
  owner_id: string
  athlete_id: string
  starts_at: string // ISO
  duration_min: number
  type: ApptType
  notes: string
  done: boolean
}

export interface Note {
  id: string
  owner_id: string
  athlete_id: string
  body: string
  created_at: string
}

export interface Profile {
  id: string
  display_name: string
  business_name: string
  phone: string
  logo_path: string | null
  stale_weeks: number
}

export interface DB {
  athletes: Athlete[]
  measurements: Measurement[]
  photos: Photo[]
  plans: Plan[]
  payments: Payment[]
  appointments: Appointment[]
  notes: Note[]
}
export type TableName = keyof DB
