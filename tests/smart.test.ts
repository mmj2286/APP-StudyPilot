import { describe, expect, it } from 'vitest'
import { DEFAULT_CRITERIA, itemMastery, type MLog } from '../src/domain/mastery'
import { buildSmartQueue } from '../src/domain/smart'
import { retrievability } from '../src/domain/fsrs'
import { useTestDb } from '../src/data/db'
import { saveCard, recordReview } from '../src/data/cards'
import { masteryAll, smartQueue } from '../src/data/mastery'
import { saveSettings } from '../src/data/settings'

const log = (cardId: string, day: string, rating: number, h = 10): MLog => ({ cardId, reviewedAt: `${day}T${String(h).padStart(2, '0')}:00:00.000Z`, rating, dayKey: day })
const base = { itemCode: 'IV-9', cardIds: ['a', 'b'], retention: new Map<string, number>(), studied: false, openRecurrent: 0 }

describe('domínio por item', () => {
  it('não iniciado → estudado → revisado', () => {
    expect(itemMastery({ ...base, logs: [] }).level).toBe('nao_iniciado')
    expect(itemMastery({ ...base, logs: [], studied: true }).level).toBe('estudado')
    const r = itemMastery({ ...base, logs: [log('a', '2027-01-04', 3), log('b', '2027-01-04', 1)] })
    expect(r.level).toBe('revisado')
    expect(r.next.join(' ')).toMatch(/70%.*50%|2 dias diferentes \(tem 1\)/)
  })

  it('em consolidação com ≥70% em 2 dias; mostra o que falta para dominar', () => {
    const r = itemMastery({ ...base, logs: [log('a', '2027-01-04', 3), log('b', '2027-01-05', 3), log('a', '2027-01-05', 2)], retention: new Map([['a', 0.9]]) })
    expect(r.level).toBe('consolidacao')
    expect(r.next.some((n) => /respostas/.test(n))).toBe(true)
  })

  it('acerto chutado (confiança 1) não conta como acerto', () => {
    const logs = [log('a', '2027-01-04', 3), log('b', '2027-01-05', 3)]
    expect(itemMastery({ ...base, logs }).acc).toBe(1)
    expect(itemMastery({ ...base, logs: logs.map((l) => ({ ...l, confidence: 1 })) }).acc).toBe(0)
  })

  it('dominado exige tudo; erro recorrente aberto ou retenção baixa derrubam', () => {
    const days = ['2027-01-04', '2027-01-06', '2027-01-08', '2027-01-12']
    const logs = days.flatMap((d) => [log('a', d, 3), log('b', d, 3), log('a', d, 4, 11)])
    const ok = { ...base, logs, retention: new Map([['a', 0.93], ['b', 0.9]]) }
    expect(itemMastery(ok).level).toBe('dominado')
    expect(itemMastery({ ...ok, openRecurrent: 1 }).level).toBe('consolidacao')
    expect(itemMastery({ ...ok, retention: new Map([['a', 0.6], ['b', 0.7]]) }).level).toBe('consolidacao')
    // erros recentes derrubam até "Revisado" (janela das últimas 20)
    const bad = [...logs, ...Array.from({ length: 12 }, (_, i) => log('b', '2027-01-13', 1, 8 + (i % 10)))]
    expect(itemMastery({ ...ok, logs: bad }).level).toBe('revisado')
    // critérios ajustáveis
    expect(itemMastery(ok, { ...DEFAULT_CRITERIA, masterAttempts: 50 }).level).toBe('consolidacao')
  })

  it('retenção FSRS: undefined para novo, entre 0 e 1 para visto', () => {
    expect(retrievability(undefined, new Date())).toBeUndefined()
    const r = retrievability({ due: '2027-01-10T00:00:00Z', stability: 5, difficulty: 5, elapsedDays: 0, scheduledDays: 5, reps: 2, lapses: 0, learningSteps: 0, state: 'review', lastReview: '2027-01-05T00:00:00Z' }, new Date('2027-01-08T00:00:00Z'))
    expect(r).toBeGreaterThan(0.5)
    expect(r).toBeLessThan(1)
  })
})

describe('revisão inteligente', () => {
  const now = new Date('2027-02-01T12:00:00Z')
  const C = (id: string, itemCode: string) => ({ id, itemCode, validation: 'validado', createdAt: `2027-01-01T00:00:0${id.length}Z` })
  const S = (due: string, lastReview = '2027-01-30T00:00:00Z') => ({ cardId: '', due, state: 'review', lastReview })
  it('ordem das faixas, sem repetir cartão, intercalando matérias', () => {
    const cards = [C('v1', 'I-1'), C('v2', 'II-1'), C('v3', 'I-2'), C('r1', 'III-1'), C('f1', 'IV-1'), C('n1', 'I-5'), C('n2', 'II-9'), C('p1', 'I-6'), C('o1', 'V-1'), C('x', 'I-1')]
    const states = new Map<string, ReturnType<typeof S>>([
      ['v1', S('2027-01-20T00:00:00Z')], ['v2', S('2027-01-25T00:00:00Z')], ['v3', S('2027-01-21T00:00:00Z')],
      ['r1', S('2027-03-01T00:00:00Z')], ['f1', S('2027-03-01T00:00:00Z')], ['p1', S('2027-03-01T00:00:00Z')],
      ['o1', S('2027-03-01T00:00:00Z', '2026-12-01T00:00:00Z')], ['x', S('2027-03-01T00:00:00Z')],
    ])
    const q = buildSmartQueue({
      cards, states, now, retention: new Map([['f1', 0.7]]), recurrentOpen: new Set(['r1', 'v1']),
      levels: new Map([['IV-1', 'revisado'], ['I-1', 'dominado']]), planOrder: new Map([['II-9', 1], ['I-5', 2]]), upcoming: ['I-6'], newLimitLeft: 1,
    })
    expect(q.map((e) => `${e.reason}:${e.id}`)).toEqual([
      'vencido:v1', 'vencido:v2', 'vencido:v3', // I, II, I — intercalado por matéria, mais atrasado primeiro
      'recorrente:r1', 'fraco:f1', 'novo:n2', 'plano:p1', 'antigo:o1',
    ])
  })

  it('faixas de confiança: ilusão logo após vencidos; acerto frágil após recorrentes (RF-14)', () => {
    const cards = [C('v1', 'I-1'), C('r1', 'III-1'), C('i1', 'II-1'), C('g1', 'IV-1'), C('o1', 'V-1')]
    const states = new Map<string, ReturnType<typeof S>>([
      ['v1', S('2027-01-20T00:00:00Z')], ['r1', S('2027-03-01T00:00:00Z')], ['i1', S('2027-03-01T00:00:00Z')],
      ['g1', S('2027-03-01T00:00:00Z')], ['o1', S('2027-03-01T00:00:00Z', '2026-12-01T00:00:00Z')],
    ])
    const q = buildSmartQueue({
      cards, states, now, retention: new Map(), recurrentOpen: new Set(['r1', 'i1']), illusion: new Set(['i1', 'v1']), fragile: new Set(['g1']),
      levels: new Map(), planOrder: new Map(), upcoming: [], newLimitLeft: 0,
    })
    expect(q.map((e) => `${e.reason}:${e.id}`)).toEqual(['vencido:v1', 'ilusao:i1', 'recorrente:r1', 'fragil:g1', 'antigo:o1'])
  })
})

describe('domínio e fila no banco', () => {
  it('cartão respondido entra no domínio; fila respeita critérios salvos', async () => {
    useTestDb(`smart-${Math.random()}`)
    const c = await saveCard({ type: 'qa', front: 'F', back: 'B', itemCode: 'IV-9', source: { itemCode: 'IV-9', locator: 'x' }, validation: 'validado' })
    expect((await masteryAll()).byItem.get('IV-9')?.level).toBe('nao_iniciado')
    expect((await smartQueue()).map((e) => e.reason)).toEqual(['novo'])
    await recordReview(c.id, 3, 1000, 's1')
    const m = (await masteryAll()).byItem.get('IV-9')!
    expect(m.level).toBe('revisado')
    await saveSettings({ mastery: { ...DEFAULT_CRITERIA, consolidDays: 1 } })
    expect((await masteryAll()).byItem.get('IV-9')!.level).toBe('consolidacao')
  })
})
