import { describe, expect, it } from 'vitest'
import { ageAt, bodyFat, crossValidate, validate, withDerived } from '../formulas'
import { waLink } from '../format'
import { effectiveStatus } from '../selectors'
import type { Payment } from '../types'

describe('fórmulas de % de grasa', () => {
  it('Yuhasz mujer: Σ6 = 100 mm → 19,1 %', () => {
    const sf = { triceps: 20, subscapular: 15, supraspinale: 15, abdominal: 20, thigh: 20, calf: 10 }
    expect(bodyFat('yuhasz', sf, 'mujer', 30)).toEqual({ fat_pct: 19.1, sum: 100, missing: [] })
  })
  it('Jackson-Pollock 3 hombre: Σ = 60 mm, 30 años → 17,9 %', () => {
    const r = bodyFat('jp3', { pectoral: 15, abdominal: 25, thigh: 20 }, 'hombre', 30)
    expect(r.fat_pct).toBe(17.9)
  })
  it('Durnin-Womersley hombre 25 años: Σ = 40 mm → 16,2 %', () => {
    const r = bodyFat('durnin', { biceps: 5, triceps: 10, subscapular: 12, iliac_crest: 13 }, 'hombre', 25)
    expect(r.fat_pct).toBe(16.2)
  })
  it('JP7 informa de los pliegues que faltan', () => {
    const r = bodyFat('jp7', { triceps: 10 }, 'mujer', 30)
    expect(r.fat_pct).toBeNull()
    expect(r.missing).toHaveLength(6)
  })
})

describe('valores derivados y validación', () => {
  it('calcula IMC, masa grasa y masa magra', () => {
    expect(withDerived({ weight: 80, height: 180, fat_pct: 20 })).toMatchObject({ bmi: 24.7, fat_mass: 16, lean_mass: 64 })
  })
  it('rechaza valores imposibles', () => {
    expect(validate('composition', 'weight', 500)).toMatch(/no es un valor posible/)
    expect(validate('skinfolds', 'triceps', 12)).toBeNull()
  })
  it('detecta brazo contraído menor que relajado', () => {
    expect(crossValidate({ composition: {}, girths: { arm_relaxed: 32, arm_flexed: 30 } })).toHaveLength(1)
  })
  it('edad exacta en una fecha', () => {
    expect(ageAt('2000-06-15', '2026-06-14')).toBe(25)
    expect(ageAt('2000-06-15', '2026-06-15')).toBe(26)
  })
})

describe('cobros y WhatsApp', () => {
  const p = { status: 'pendiente', due_date: '2026-01-01' } as Payment
  it('un pendiente con fecha pasada cuenta como vencido', () => {
    expect(effectiveStatus(p, '2026-02-01')).toBe('vencido')
    expect(effectiveStatus(p, '2025-12-01')).toBe('pendiente')
  })
  it('añade el prefijo 34 a móviles españoles', () => {
    expect(waLink('600 123 456', 'Hola')).toBe('https://wa.me/34600123456?text=Hola')
    expect(waLink('+44 7700 900123', 'Hi')).toBe('https://wa.me/447700900123?text=Hi')
  })
})
