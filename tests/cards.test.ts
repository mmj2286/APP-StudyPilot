import { review, previews, fmtInterval, type SchedState } from '../src/domain/fsrs'
import { buildQueue, interleave, parseCloze, requeue } from '../src/domain/session'
import { useTestDb } from '../src/data/db'
import { recordReview, saveCard, sessionQueue, studyCounts, statesMap, undoReview } from '../src/data/cards'
import { saveSettings } from '../src/data/settings'

const T0 = new Date('2027-01-04T10:00:00Z')

describe('FSRS (E4)', () => {
  it('cartão novo: Errei volta em 1 min, Bom em 10 min; depois vira revisão em dias', () => {
    const p = previews(undefined, T0)
    expect(p[1]).toBe('1 min')
    expect(p[3]).toBe('10 min')
    let s: SchedState = review(undefined, 3, T0)
    expect(s.state).toBe('learning')
    const t1 = new Date(s.due)
    s = review(s, 3, t1)
    expect(s.state).toBe('review')
    expect(new Date(s.due).getTime() - t1.getTime()).toBeGreaterThan(20 * 3600_000)
    const lapse = review(s, 1, new Date(s.due))
    expect(lapse.state).toBe('relearning')
    expect(lapse.lapses).toBe(1)
  })

  it('retenção maior → intervalos menores', () => {
    const base = review(review(undefined, 3, T0), 3, new Date(T0.getTime() + 600_000))
    const at = new Date(base.due)
    const d90 = new Date(review(base, 3, at, 0.9).due).getTime()
    const d95 = new Date(review(base, 3, at, 0.95).due).getTime()
    expect(d95).toBeLessThan(d90)
  })

  it('formata intervalos', () => {
    expect(fmtInterval(60_000)).toBe('1 min')
    expect(fmtInterval(3 * 3600_000)).toBe('3 h')
    expect(fmtInterval(4 * 86400_000)).toBe('4 d')
  })
})

describe('fila da sessão', () => {
  const c = (id: string, itemCode: string, validation = 'validado', createdAt = '2026-12-01') => ({ id, itemCode, validation, createdAt })
  it('vencidos primeiro, intercalados; novos na ordem do plano e no limite diário; rascunhos fora', () => {
    const cards = [c('a', 'I-1'), c('b', 'I-2'), c('x', 'IV-1'), c('n1', 'IV-4'), c('n2', 'I-2'), c('n3', 'I-1'), c('r', 'I-1', 'rascunho')]
    const states = new Map([
      ['a', { cardId: 'a', due: '2027-01-03T00:00:00Z', state: 'review' }],
      ['b', { cardId: 'b', due: '2027-01-02T00:00:00Z', state: 'review' }],
      ['x', { cardId: 'x', due: '2027-01-04T09:00:00Z', state: 'review' }],
    ])
    const q = buildQueue({ cards, states, now: T0, newLimit: 2, newDoneToday: 0, planOrder: new Map([['IV-4', 0], ['I-1', 1], ['I-2', 2]]) })
    expect(q.due).toEqual(['b', 'x', 'a'])
    expect(q.fresh).toEqual(['n1', 'n3'])
    expect(buildQueue({ cards, states, now: T0, newLimit: 2, newDoneToday: 2, planOrder: new Map() }).fresh).toEqual([])
  })
  it('intercala e reinsere cartão que vence logo', () => {
    expect(interleave(['I1', 'I2', 'V1'], (x) => x[0]!)).toEqual(['I1', 'V1', 'I2'])
    expect(requeue(['a', 'b', 'c', 'd', 'e'], 'a', new Date(T0.getTime() + 60_000), T0)).toEqual(['b', 'c', 'd', 'a', 'e'])
    expect(requeue(['a', 'b'], 'a', new Date(T0.getTime() + 86400_000), T0)).toEqual(['b'])
  })
  it('lacuna', () => {
    expect(parseCloze('Validade de {{3 anos}} do certificado')).toEqual({ front: 'Validade de […] do certificado', answers: ['3 anos'] })
  })
})

describe('cartões no banco', () => {
  it('cria, revisa, guarda estado e log; respeita limite de novos', async () => {
    useTestDb(`cards-${Math.random()}`)
    await saveSettings({ newCardsPerDay: 1 })
    const src = { itemCode: 'I-1', locator: 'teste' }
    const a = await saveCard({ type: 'qa', front: 'P1', back: 'R1', itemCode: 'I-1', source: src })
    await saveCard({ type: 'qa', front: 'P2', back: 'R2', itemCode: 'I-1', source: src })
    await saveCard({ type: 'qa', front: 'P3', back: 'R3', itemCode: 'I-1', source: src, validation: 'rascunho', origin: 'gerado' })
    expect(await studyCounts()).toMatchObject({ due: 0, freshLimitLeft: 1, drafts: 1, total: 2 })
    const q = await sessionQueue()
    expect(q).toHaveLength(1)
    await recordReview(a.id, 3, 4000, 's1')
    expect((await statesMap()).get(a.id)?.state).toBe('learning')
    expect(await studyCounts()).toMatchObject({ newToday: 1, freshLimitLeft: 0, reviewedToday: 1 })
  })

  it('desfazer a nota: o cartão volta ao estado anterior e a resposta some das contas', async () => {
    useTestDb(`undo-${Math.random()}`)
    const a = await saveCard({ type: 'qa', front: 'P1', back: 'R1', itemCode: 'I-1', source: { itemCode: 'I-1', locator: 't' } })
    const r1 = await recordReview(a.id, 3, 1000, 's1')
    await undoReview(r1.undo)
    expect((await statesMap()).get(a.id)).toBeUndefined()
    expect(await studyCounts()).toMatchObject({ reviewedToday: 0, newToday: 0, freshLimitLeft: 1 })
    await recordReview(a.id, 3, 1000, 's1')
    const before = (await statesMap()).get(a.id)
    const r2 = await recordReview(a.id, 1, 1000, 's1')
    await undoReview(r2.undo)
    const after = (await statesMap()).get(a.id)
    expect(after?.state).toBe(before?.state)
    expect(after?.due).toBe(before?.due)
    expect((await studyCounts()).reviewedToday).toBe(1)
  })
})
