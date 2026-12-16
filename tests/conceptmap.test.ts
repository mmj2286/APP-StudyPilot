import { describe, expect, it } from 'vitest'
import { ConceptData, buildMap, conceptMaterial, findGaps, layers, norm, relationCards, type ConceptEntry, type Material } from '../src/domain/conceptmap'
import type { MLog } from '../src/domain/mastery'

// mapa de teste genérico (o real fica só no repositório privado)
const mk = (key: string, items: string[], keywords: string[], prereqs: string[] = []): ConceptEntry =>
  ({ id: `ct-conceito-${key}`, key, title: key.toUpperCase(), d: ConceptData.parse({ area: 'I', items, summary: '', keywords, prereqs: prereqs.map((k) => ({ key: k, why: `${k} explica ${key}` })) }) })
const A = mk('a', ['I-1'], ['alfa'])
const B = mk('b', ['I-1'], ['beta'], ['a'])
const C = mk('c', ['I-2'], ['gama'], ['b', 'a'])
const LIST = [A, B, C]
const mat: Material[] = [
  ...Array.from({ length: 6 }, (_, i) => ({ id: `a${i}`, itemCode: 'I-1', text: norm(' Questão sobre ALFA ') })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: `b${i}`, itemCode: 'I-1', text: norm(' béta ') })),
  { id: 'x', itemCode: 'I-9', text: ' alfa ' }, // outro item: não conta
  { id: 'r1', itemCode: 'I-2', text: ' relação ', relations: ['c', 'b'] },
]
const day = (d: number) => `2027-01-${String(d).padStart(2, '0')}`
const L = (id: string, d: number, rating: number): MLog => ({ cardId: id, reviewedAt: `${day(d)}T10:00:00Z`, rating, dayKey: day(d) })
const now = new Date('2027-01-20T12:00:00Z')

describe('mapa de conhecimento (RF-19)', () => {
  it('material: palavra-chave nos itens do conceito (sem acento) ou cartão de relação', () => {
    expect(conceptMaterial(A, mat)).toEqual(['a0', 'a1', 'a2', 'a3', 'a4', 'a5'])
    expect(conceptMaterial(B, mat)).toContain('b5')
    expect(conceptMaterial(B, mat)).toContain('r1')
    expect(conceptMaterial(C, mat)).toEqual(['r1'])
  })
  it('camadas pelos pré-requisitos e ciclo não trava', () => {
    expect([...layers(LIST)]).toEqual(expect.arrayContaining([['a', 0], ['b', 1], ['c', 2]]))
    const cyc = [mk('x', ['I-1'], ['x'], ['y']), mk('y', ['I-1'], ['y'], ['x'])]
    expect(layers(cyc).size).toBe(2)
  })
  it('lacunas: base fraca primeiro; prontos para avançar; base fraca sob conceito em andamento', () => {
    // A fraco (errou), B ok (acertos em 2 dias), C sem respostas
    const logs = [...[0, 1, 2, 3, 4].map((i) => L(`a${i}`, 10, 1)), ...[0, 1, 2, 3, 4].map((i) => L(`b${i}`, 10 + (i % 2), 3))]
    const m = buildMap(LIST, mat, logs, now)
    expect(m.get('a')!.status).toBe('fraco')
    expect(m.get('b')!.status).toBe('ok')
    expect(m.get('c')!.status).toBe('nao_testado')
    expect(m.get('a')!.dependents.sort()).toEqual(['b', 'c'])
    const g = findGaps(m)
    expect(g.base).toEqual(['a'])
    expect(g.next).toEqual([]) // C depende de A fraco
    expect(g.shaky).toEqual([{ key: 'b', weakPrereqs: ['a'] }])
  })
  it('cartões de relação: um por dependência, ligados aos dois conceitos', () => {
    const rc = relationCards(LIST)
    expect(rc).toHaveLength(3)
    expect(rc[0]).toMatchObject({ key: 'a>b', concepts: ['b', 'a'], back: 'a explica b', itemCode: 'I-1' })
    expect(rc[0]!.front).toContain('"A"')
  })
})
