import { describe, expect, it } from 'vitest'
import { applyDims, combineDims, evalDim, isRelationalCard, memorizarDim, pickForTraining, RESOLVER, type DimResult } from '../src/domain/dimensions'
import { itemMastery, type MLog } from '../src/domain/mastery'

const now = new Date('2027-03-01T12:00:00Z')
const L = (id: string, day: string, rating: number, confidence?: number): MLog => ({ cardId: id, reviewedAt: `${day}T10:00:00.000Z`, rating, dayKey: day, confidence })
const qs = new Set(['q:1', 'q:2', 'q:3', 'q:4', 'q:5'])

describe('domínio em 3 dimensões (RF-15)', () => {
  it('resolver: sem material, não testado, fraco, parcial, ok', () => {
    expect(evalDim('resolver', new Set(), [], now, RESOLVER).status).toBe('sem_material')
    expect(evalDim('resolver', qs, [], now, RESOLVER).status).toBe('nao_testado')
    expect(evalDim('resolver', qs, [L('q:1', '2027-02-27', 1), L('q:2', '2027-02-27', 3)], now, RESOLVER).status).toBe('fraco')
    const good = [L('q:1', '2027-02-26', 3), L('q:2', '2027-02-26', 3), L('q:3', '2027-02-28', 3), L('q:4', '2027-02-28', 3), L('q:5', '2027-02-28', 3)]
    expect(evalDim('resolver', qs, good.slice(0, 3), now, RESOLVER).status).toBe('parcial') // poucas respostas
    expect(evalDim('resolver', qs, good, now, RESOLVER).status).toBe('ok')
    // respostas de outro item não contam
    expect(evalDim('resolver', qs, [...good, L('q:9', '2027-02-28', 1), L('q:9', '2027-02-28', 1)], now, RESOLVER).status).toBe('ok')
  })

  it('chute não conta e evidência antiga vira parcial', () => {
    const chutes = ['q:1', 'q:2', 'q:3', 'q:4', 'q:5'].map((id, i) => L(id, i < 2 ? '2027-02-26' : '2027-02-28', 3, 1))
    expect(evalDim('resolver', qs, chutes, now, RESOLVER).status).toBe('fraco')
    const old = ['q:1', 'q:2', 'q:3', 'q:4', 'q:5'].map((id, i) => L(id, i < 2 ? '2026-12-01' : '2026-12-03', 3))
    const r = evalDim('resolver', qs, old, now, RESOLVER)
    expect(r.status).toBe('parcial')
    expect(r.next).toMatch(/refazer/)
  })

  it('aprendido exige todas as dimensões com material; dominado cai se resolver falta', () => {
    const ok = (dim: 'memorizar' | 'resolver' | 'relacionar'): DimResult => ({ dim, status: 'ok', attempts: 5, acc: 1, days: 3, why: '' })
    const sem = (dim: 'relacionar'): DimResult => ({ dim, status: 'sem_material', attempts: 0, acc: null, days: 0, why: '' })
    expect(combineDims('X', { memorizar: ok('memorizar'), resolver: ok('resolver'), relacionar: sem('relacionar') }).learned).toBe(true)
    const weak = combineDims('X', { memorizar: ok('memorizar'), resolver: { ...ok('resolver'), status: 'nao_testado', next: 'Responda para medir.' }, relacionar: sem('relacionar') })
    expect(weak.learned).toBe(false)
    expect(weak.gaps).toEqual(['resolver'])
    const days = ['2027-01-04', '2027-01-06', '2027-01-08', '2027-01-12']
    const m = itemMastery({ itemCode: 'X', cardIds: ['a', 'b'], retention: new Map([['a', 0.93], ['b', 0.9]]), studied: true, openRecurrent: 0,
      logs: days.flatMap((d) => [L('a', d, 3), L('b', d, 3), { ...L('a', d, 4), reviewedAt: `${d}T11:00:00.000Z` }]) })
    expect(m.level).toBe('dominado')
    expect(memorizarDim(m).status).toBe('ok')
    const adj = applyDims(m, weak)
    expect(adj.level).toBe('consolidacao')
    expect(adj.next[0]).toMatch(/Resolver/)
    expect(combineDims('X', { memorizar: { ...ok('memorizar'), status: 'sem_material' }, resolver: { ...ok('resolver'), status: 'sem_material' }, relacionar: sem('relacionar') }).learned).toBe(false)
  })

  it('material relacional e ordem de treino', () => {
    expect(isRelationalCard({ type: 'caso' })).toBe(true)
    expect(isRelationalCard({ type: 'qa', tags: ['contraste'] })).toBe(true)
    expect(isRelationalCard({ type: 'qa', tags: ['reescrito'] })).toBe(false)
    const order = pickForTraining(['q:1', 'q:2', 'q:3', 'q:4'], [L('q:1', '2027-02-01', 3), L('q:2', '2027-02-20', 1), L('q:3', '2027-01-01', 3), L('q:3', '2027-02-25', 3, 1)], 4)
    expect(order).toEqual(['q:4', 'q:2', 'q:3', 'q:1']) // nunca respondida, errada, chutada, acertada
  })
})
