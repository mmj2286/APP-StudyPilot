import { describe, expect, it } from 'vitest'
import { bpJapanese, bpNayak, CALCS, chainStopForce, checkAnswer, defaults, froudeDepth, nayakDepth, squatBarrass, trainValues } from '../src/domain/calc/calculators'
import { num } from '../src/features/tools/CalcPage'

describe('calculadora (RF-16): exemplos dos resumos', () => {
  it('Barrass: Cb·V²/100 e o dobro em canal', () => {
    expect(squatBarrass(0.8, 10, false)).toBeCloseTo(0.8)
    expect(squatBarrass(0.8, 10, true)).toBeCloseTo(1.6)
  })
  it('Nayak: exemplo LOA 300 m, calado 17 m → 20,94 m', () => {
    const n = nayakDepth({ draft: 17, loa: 300, sinkPct: 0.2, squat: 0.35, depthChart: 20, ukcPct: 15 })
    expect(n.maxDraft).toBeCloseTo(17.95)
    expect(n.ukc).toBeCloseTo(2.69, 2)
    expect(n.minDepth).toBeCloseTo(20.94, 2)
  })
  it('Fragoso & Cajaty: Δ 335.000 t → 241 t; Δ < 100.000 → Δ/1000', () => {
    expect(bpJapanese(335000)).toBeCloseTo(241)
    expect(bpJapanese(60000)).toBeCloseTo(60)
    expect(bpNayak(100000)).toBeCloseTo(0.075 * 100000 ** 0.6)
  })
  it('Larsson & Raven: h = 15 m → √(g·h) ≈ 12,1 m/s', () => {
    expect(Math.sqrt(9.81 * 15)).toBeCloseTo(12.13, 1)
    expect(froudeDepth(10, 15)).toBeCloseTo((10 * 0.514) / Math.sqrt(9.81 * 15))
  })
  it('Fonseca: F = 13,5·D·V²/L', () => {
    expect(chainStopForce(30000, 1, 100)).toBeCloseTo(4050)
  })
  it('todas as calculadoras calculam com os valores padrão e com sorteios', () => {
    let seed = 1
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (const c of CALCS) {
      const o = c.compute(defaults(c))
      expect(o.results.length).toBeGreaterThan(0)
      expect(o.steps.length).toBeGreaterThan(0)
      expect(o.results.some((r) => r.key === c.trainKey)).toBe(true)
      for (let i = 0; i < 20; i++) {
        const v = trainValues(c, rand)
        for (const f of c.fields) if (f.train) { expect(v[f.key]).toBeGreaterThanOrEqual(f.train[0]); expect(v[f.key]).toBeLessThanOrEqual(f.train[1] + 1e-9) }
        expect(c.compute(v).results.every((r) => Number.isFinite(r.value))).toBe(true)
      }
    }
    const est = CALCS.find((c) => c.id === 'estabilidade')!
    expect(est.compute({ ...defaults(est), km: 9, kg: 8 }).results.find((r) => r.key === 'gm')!.value).toBeCloseTo(1)
  })
  it('conferência com tolerância e leitura de números em português', () => {
    expect(checkAnswer(20.94, 20.9, 0.05)).toBe(true)
    expect(checkAnswer(20.94, 18, 0.05)).toBe(false)
    expect(num('0,8')).toBe(0.8)
    expect(num('0.8')).toBe(0.8)
    expect(num('120.000')).toBe(120000)
    expect(num('1.234,5')).toBe(1234.5)
  })
})
