import { describe, expect, it } from 'vitest'
import { groupSections, pendingCards } from '../src/domain/readingBlocks'

const S = (id: string, cards: number, title = id) => ({ id, title, minutes: 1, cards })

describe('blocos de teste da leitura (RF-20)', () => {
  it('junta seções até o alvo de cartões', () => {
    const b = groupSections([S('a', 6), S('b', 13), S('c', 32), S('d', 8), S('e', 15), S('f', 7)], 24)
    expect(b.map((x) => x.sectionIds)).toEqual([['a', 'b', 'c'], ['d', 'e', 'f']])
    expect(b.map((x) => x.cards)).toEqual([51, 30])
    expect(b.map((x) => x.n)).toEqual([1, 2])
  })
  it('capítulo novo fecha o bloco que já tem metade do alvo; último bloco pequeno junta-se ao anterior', () => {
    const b = groupSections([S('a', 8), S('b', 6), S('c', 5, 'CAPÍTULO 2 — DOS PRÁTICOS'), S('d', 20), S('e', 3)], 24)
    expect(b.map((x) => x.sectionIds)).toEqual([['a', 'b'], ['c', 'd', 'e']])
    const small = groupSections([S('a', 30), S('b', 2)], 24)
    expect(small.map((x) => x.sectionIds)).toEqual([['a', 'b']])
  })
  it('seções sem cartões entram no bloco seguinte e resumo sem cartões vira um bloco só', () => {
    expect(groupSections([S('a', 0), S('b', 0)], 12)).toEqual([{ n: 1, sectionIds: ['a', 'b'], cards: 0, minutes: 2 }])
  })
  it('pendentes: lidos e não respondidos depois da leitura', () => {
    const cards = [{ id: 'c1', sectionId: 's1' }, { id: 'c2', sectionId: 's1' }, { id: 'c3', sectionId: 's2' }, { id: 'c4', sectionId: 's3' }]
    const readAt = new Map([['s1', '2026-12-10T10:00:00Z'], ['s2', '2026-12-12T10:00:00Z']])
    const last = new Map([['c1', '2026-12-11T09:00:00Z'], ['c3', '2026-12-11T09:00:00Z']])
    expect(pendingCards(cards, readAt, last)).toEqual(['c2', 'c3']) // c3 respondido antes de ler; c4 não lido
  })
})

import { blockPerf, sumBlocks, type BLog } from '../src/domain/readingBlocks'
describe('desempenho por bloco (RF-21)', () => {
  const ids = Array.from({ length: 10 }, (_, i) => `c${i}`)
  const now = new Date('2026-12-26T12:00:00Z')
  const ses = (sid: string, day: string, right: number, n = 10, conf?: number): BLog[] =>
    ids.slice(0, n).map((id, i) => ({ cardId: id, reviewedAt: `${day}T10:${String(i).padStart(2, '0')}:00Z`, rating: i < right ? 3 : 1, sessionId: sid, confidence: conf }))
  it('sem tentativa: não testado; vale a última tentativa e a 1ª resposta de cada cartão', () => {
    expect(blockPerf(ids, [], now).status).toBe('nao_testado')
    const retry: BLog = { cardId: 'c9', reviewedAt: '2026-12-20T11:00:00Z', rating: 3, sessionId: 's2' } // errado que voltou na sessão
    const p = blockPerf(ids, [...ses('s1', '2026-12-10', 5), ...ses('s2', '2026-12-20', 8), retry], now)
    expect(p.last).toMatchObject({ answered: 10, correct: 8, acc: 0.8 })
    expect(p.prev?.acc).toBe(0.5)
    expect(p.mean).toBeCloseTo(0.65)
    expect(p.status).toBe('ok')
  })
  it('fraco, regular, refazer (> 30 dias), chute não conta e sessão com poucos cartões do bloco é ignorada', () => {
    expect(blockPerf(ids, ses('s', '2026-12-20', 5), now).status).toBe('fraco')
    expect(blockPerf(ids, ses('s', '2026-12-20', 7), now).status).toBe('regular')
    expect(blockPerf(ids, ses('s', '2026-11-01', 9), now).status).toBe('refazer')
    expect(blockPerf(ids, ses('s', '2026-12-20', 10, 10, 1), now).status).toBe('fraco')
    expect(blockPerf(ids, ses('s', '2026-12-20', 2, 2), now).status).toBe('nao_testado') // 2 de 10 < 30%
  })
  it('soma ponderada pelos cartões respondidos', () => {
    const a = blockPerf(ids, ses('s1', '2026-12-20', 8), now), b = blockPerf(ids.slice(0, 5), ses('s2', '2026-12-21', 1, 5), now)
    const s = sumBlocks([{ perf: a }, { perf: b }, { perf: { status: 'nao_testado', mean: null, tries: 0 } }])
    expect(s).toMatchObject({ blocks: 3, tested: 2, ok: 1, fraco: 1, nao_testado: 1 })
    expect(s.acc).toBeCloseTo(9 / 15)
  })
})
