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
