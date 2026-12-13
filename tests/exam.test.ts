import { describe, expect, it } from 'vitest'
import { assemble, cardQuestion, examHistory, grade, quotas, shuffleOptions, variants, type BankQ, type ExamCard, type TExamItem } from '../src/domain/exam'
import { useTestDb } from '../src/data/db'
import { saveCard, logsSince } from '../src/data/cards'
import { answer, createSimulation, finish, getSimulation, saveQuestion, toggleMark } from '../src/data/exam'
import { errorBook } from '../src/data/errors'

const card = (id: string, itemCode: string, front: string, back: string): ExamCard => ({ id, type: 'qa', front, back, itemCode, source: { locator: 'Livro, cap. 1' }, validation: 'validado' })
const POOL: ExamCard[] = [
  card('c1', 'IV-9', 'LESTA: em quantos dias úteis cabe recurso da decisão?', '5 dias'),
  card('c2', 'IV-9', 'LESTA: qual o máximo da suspensão?', '12 meses'),
  card('c3', 'IV-9', 'LESTA: após quantos anos do cancelamento cabe reabilitação?', '2 anos'),
  card('c4', 'IV-9', 'Quem aplica a multa da LESTA?', 'Autoridade marítima.'),
  card('c5', 'IV-8', 'Tribunal Marítimo: prazo da defesa escrita?', '15 dias'),
  card('c6', 'IV-8', 'Tribunal Marítimo: prazo do agravo?', '5 dias'),
  card('c7', 'I-1', 'Regra do cubo: dobrando a velocidade, quantas vezes a potência?', '8 vezes'),
  card('c8', 'IV-8', 'Tribunal Marítimo: comparação × diferença.', '10 dias'),
]
const bankQ = (id: string, itemCode: string, points = 1.3): BankQ => ({
  id, itemCode, kind: 'unica', stem: `Questão ${id}`, options: ['A', 'B', 'C', 'D', 'E'], answer: 2, explanation: 'porque C', points, source: { locator: 'Lei 9.537, art. 1º' }, validation: 'validado',
})
const seq = () => { let i = 0; return () => ((i++ * 0.37) % 1) }

describe('simulado — domínio', () => {
  it('divide as questões entre matérias pelos itens do edital', () => {
    const q = quotas(new Map([['I', 11], ['II', 13], ['III', 17], ['IV', 25], ['V', 6], ['VI', 3], ['VII', 10]]), 60)
    expect([...q.values()].reduce((a, b) => a + b, 0)).toBe(60)
    expect(q.get('IV')).toBe(18)
    expect(q.get('VI')).toBe(2)
  })

  it('questão de cartão: só pergunta com resposta numérica; opções da mesma grandeza, em ordem crescente', () => {
    const q = cardQuestion(POOL[4]!, POOL, seq())!
    expect(q.options).toHaveLength(5)
    expect(new Set(q.options).size).toBe(5)
    expect(q.options[q.answer]).toBe('15 dias')
    expect(q.options.every((o) => / dias$/.test(o))).toBe(true)
    const nums = q.options.map((o) => parseFloat(o))
    expect([...nums].sort((a, b) => a - b)).toEqual(nums)
    expect(cardQuestion(POOL[3]!, POOL)).toBeNull() // resposta em texto: não vira questão
    expect(cardQuestion(POOL[7]!, POOL)).toBeNull() // frente não é pergunta
    expect(variants(80, '%').every((v) => v <= 100)).toBe(true)
  })

  it('montagem: só questões aprovadas do banco, ordem por matéria (cartões não entram)', () => {
    const items = assemble({ bank: [bankQ('q1', 'IV-9'), bankQ('q3', 'I-1'), { ...bankQ('q2', 'IV-8'), validation: 'rascunho' }], cards: POOL, weights: new Map([['IV', 1], ['I', 1]]), disciplines: ['IV', 'I'], count: 4, rnd: seq() })
    expect(items.map((i) => i.ref)).toEqual(['q:q3', 'q:q1'])
    expect(items.every((i) => i.from === 'banco')).toBe(true)
  })

  it('não repete enquanto houver inédita; repetida vem com alternativas reordenadas e gabarito mantido', () => {
    const bank = ['a', 'b', 'c', 'd'].map((id) => ({ ...bankQ(id, 'IV-9'), options: ['A', 'B', 'C', 'D', 'E'], answer: 2 }))
    const hist = examHistory([{ startedAt: '2027-01-01', items: [{ ref: 'q:a' }, { ref: 'q:b' }] }, { startedAt: '2027-01-08', items: [{ ref: 'q:c' }] }])
    expect(hist.get('q:a')).toEqual({ n: 1, last: '2027-01-01' })
    const items = assemble({ bank, cards: [], weights: new Map([['IV', 1]]), disciplines: ['IV'], count: 3, history: hist, rnd: seq() })
    const refs = items.map((i) => i.ref)
    expect(refs).toContain('q:d') // a inédita entra
    expect(refs).not.toContain('q:c') // a usada mais recentemente fica de fora
    for (const it of items) expect(it.options[it.answer]).toBe('C')
    const sh = shuffleOptions({ ref: 'x', from: 'banco', itemCode: 'IV-9', kind: 'unica', stem: '', options: ['A', 'B', 'C', 'D', 'E'], answer: 2, explanation: '', points: 1, sourceLabel: '' }, () => 0)
    expect(sh.options).not.toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(sh.options[sh.answer]).toBe('C')
  })

  it('correção: pontos, escala 0–70, corte de 35, por matéria e item', () => {
    const items = [bankQ('a', 'IV-9', 2), bankQ('b', 'IV-8', 1), bankQ('c', 'I-1', 1)].map((b) => ({ ref: b.id, from: 'banco', itemCode: b.itemCode, kind: 'unica', stem: '', options: b.options, answer: 2, explanation: '', points: b.points, sourceLabel: '' })) as TExamItem[]
    const g = grade(items, [2, 0, -1])
    expect(g).toMatchObject({ earned: 2, max: 4, grade70: 35, correct: 1, answered: 2, passCut: true })
    expect(g.byDiscipline.map((b) => [b.key, b.correct, b.n])).toEqual([['I', 0, 1], ['IV', 1, 2]])
  })
})

describe('simulado — banco', () => {
  it('cria, responde, marca, entrega; erros vão ao caderno e não contam como revisão de cartões', async () => {
    useTestDb(`sim-${Math.random()}`)
    for (const c of POOL) await saveCard({ ...c, type: 'qa', origin: 'gerado', validation: 'validado', source: { itemCode: c.itemCode, locator: c.source.locator } } as never)
    const now = new Date().toISOString()
    for (const [id, item] of [['q1', 'IV-9'], ['q2', 'IV-8'], ['q3', 'IV-9']] as const)
      await saveQuestion({ ...bankQ(id, item), kind: 'unica', validation: 'validado', source: { itemCode: item, locator: 'Lei 9.537, art. 1º' }, origin: 'gerado', tags: [], createdAt: now, updatedAt: now })
    const s = await createSimulation({ mode: 'personalizado', disciplines: ['IV'], count: 3, minutes: 10 })
    expect(s.items.length).toBeGreaterThan(0)
    const qi = s.items.findIndex((i) => i.ref === 'q:q1')
    expect(qi).toBeGreaterThanOrEqual(0)
    const wi = qi === 0 ? 1 : 0
    const bi = [0, 1, 2].find((k) => k !== qi && k !== wi)!
    await answer(s.id, qi, 2) // banco: correta
    await answer(s.id, wi, (s.items[wi]!.answer + 1) % 5) // errada
    await toggleMark(s.id, wi)
    const done = (await finish(s.id))!
    expect(done.finishedAt).toBeTruthy()
    expect(done.marked[wi]).toBe(true)
    expect(done.score!.correct).toBe(1)
    expect((await answer(s.id, bi, 0))).toBeUndefined() // entregue: não muda
    expect((await getSimulation(s.id))!.answers[bi]).toBe(-1)
    const book = await errorBook()
    expect(book.map((e) => e.cardId)).toContain(s.items[wi]!.ref)
    expect(book.map((e) => e.cardId)).not.toContain('q:q1')
    expect(await logsSince('2000-01-01')).toHaveLength(0)
  })
})
