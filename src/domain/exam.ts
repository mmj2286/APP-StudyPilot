/**
 * Simulados (RF-08, TD-30): montagem, questões geradas de cartões e correção. Funções puras.
 * Formato de referência: provas PSCPP 2008/2011/2012 — objetiva, 5 opções, 0–70 pontos, eliminado abaixo de 35, 4 h.
 */
import { disciplineOf } from './session'
import { parseCloze } from './session'
import { shuffle } from './legis'

export const LETTERS = ['a', 'b', 'c', 'd', 'e'] as const
export const FULL_COUNT = 60
export const FULL_MINUTES = 240
export const SCALE = 70
export const CUT = 35

export type TExamItem = {
  ref: string; from: 'banco' | 'cartao'; itemCode: string; kind: string; stem: string; statements?: string[]
  options: string[]; answer: number; explanation: string; points: number; sourceLabel: string
}
export type BankQ = {
  id: string; itemCode: string; kind: string; stem: string; statements?: string[]; options: string[]; answer: number; explanation: string; points: number
  source: { locator: string }; validation: string; deletedAt?: string
}
export type ExamCard = { id: string; type: string; front: string; back: string; itemCode: string; explanation?: string; source: { locator: string }; validation: string; suspended?: boolean; deletedAt?: string }

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Resposta curta do cartão (o que vira a opção correta), ou null se o cartão não serve para múltipla escolha. */
export function cardAnswer(c: ExamCard): { stem: string; answer: string } | null {
  if (c.type === 'cloze') {
    const p = parseCloze(c.front)
    const a = clean(p.answers.join(' / '))
    return a && a.length <= 120 ? { stem: `Complete a lacuna: ${p.front}`, answer: a } : null
  }
  if (c.type !== 'qa' && c.type !== 'number') return null
  const first = clean(c.back.split(/\n/)[0] ?? '')
  if (!first || first.length > 140 || first.length < 1) return null
  if (/^(sim|não|v|f|verdadeiro|falso)\.?$/i.test(first)) return null
  return { stem: clean(c.front), answer: first }
}

/** Questão de opção única a partir de um cartão: 4 distratores de respostas de outros cartões (mesmo item, depois mesma matéria). */
export function cardQuestion(c: ExamCard, pool: ExamCard[], rnd: () => number = Math.random): TExamItem | null {
  const me = cardAnswer(c)
  if (!me) return null
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')
  const mine = norm(me.answer)
  const isNum = /^\s*[\d.,/%]+/.test(me.answer)
  const fits = (x: ExamCard) => {
    if (x.id === c.id) return null
    const a = cardAnswer(x)
    if (!a) return null
    const n = norm(a.answer)
    if (!n || n === mine || mine.includes(n) || n.includes(mine)) return null
    if (/^\s*[\d.,/%]+/.test(a.answer) !== isNum) return null
    const ratio = a.answer.length / me.answer.length
    return ratio >= 0.35 && ratio <= 2.8 ? a.answer : null
  }
  // distratores parecidos: mais palavras em comum com a pergunta e a resposta (mesmo item, depois mesma matéria)
  const STOP = new Set('a o e de da do das dos em no na nos nas um uma para por com que se ao à as os é ou mais qual quais quando como onde quem sua seu the of and to in is'.split(' '))
  const words = (t: string) => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)))
  const qW = words(me.stem)
  const aW = words(me.answer)
  const overlap = (a: Set<string>, b: Set<string>) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n }
  const picked: string[] = []
  const take = (list: ExamCard[]) => {
    const scored = list.map((x) => ({ x, a: fits(x) })).filter((y): y is { x: ExamCard; a: string } => !!y.a)
      .map((y) => ({ ...y, s: 2 * overlap(qW, words(y.x.front)) + overlap(aW, words(y.a)) + rnd() * 0.5 }))
      .sort((p, q) => q.s - p.s)
    for (const y of scored) {
      if (picked.length >= 4) return
      if (!picked.some((p) => norm(p) === norm(y.a))) picked.push(y.a)
    }
  }
  take(pool.filter((x) => x.itemCode === c.itemCode))
  take(pool.filter((x) => x.itemCode !== c.itemCode && disciplineOf(x.itemCode) === disciplineOf(c.itemCode)))
  if (picked.length < 4) return null
  const options = shuffle([me.answer, ...picked], rnd)
  return {
    ref: c.id, from: 'cartao', itemCode: c.itemCode, kind: 'unica', stem: me.stem, options, answer: options.indexOf(me.answer),
    explanation: c.explanation ?? (c.back.includes('\n') ? c.back : ''), points: 1, sourceLabel: c.source.locator,
  }
}

export const bankItem = (q: BankQ): TExamItem => ({
  ref: `q:${q.id}`, from: 'banco', itemCode: q.itemCode, kind: q.kind, stem: q.stem, statements: q.statements, options: q.options, answer: q.answer,
  explanation: q.explanation, points: q.points, sourceLabel: q.source.locator,
})

/** Divide n questões entre as matérias na proporção dos pesos (maiores restos). */
export function quotas(weights: Map<string, number>, n: number): Map<string, number> {
  const total = [...weights.values()].reduce((a, b) => a + b, 0)
  const out = new Map<string, number>()
  if (!total) return out
  const rows = [...weights.entries()].map(([k, w]) => { const exact = (w / total) * n; return { k, base: Math.floor(exact), rest: exact - Math.floor(exact) } })
  let left = n - rows.reduce((a, r) => a + r.base, 0)
  rows.sort((a, b) => b.rest - a.rest)
  for (const r of rows) { out.set(r.k, r.base + (left > 0 ? 1 : 0)); left-- }
  return out
}

/**
 * Monta o simulado: por matéria, primeiro questões aprovadas do banco, depois geradas de cartões.
 * itemsPerDiscipline = peso de cada matéria (itens do edital). Ordem final por matéria, como na prova.
 */
export function assemble(o: {
  bank: BankQ[]; cards: ExamCard[]; weights: Map<string, number>; disciplines: string[]; count: number; rnd?: () => number
}): TExamItem[] {
  const rnd = o.rnd ?? Math.random
  const w = new Map([...o.weights].filter(([d]) => o.disciplines.includes(d)))
  const q = quotas(w, o.count)
  const bank = o.bank.filter((b) => b.validation === 'validado' && !b.deletedAt)
  const cards = o.cards.filter((c) => c.validation === 'validado' && !c.suspended && !c.deletedAt)
  const out: TExamItem[] = []
  const order = [...q.keys()].sort((a, b) => a.localeCompare(b, 'pt', { numeric: true }))
  for (const d of order) {
    const want = q.get(d) ?? 0
    const mine: TExamItem[] = shuffle(bank.filter((b) => disciplineOf(b.itemCode) === d), rnd).slice(0, want).map(bankItem)
    const usedItems = new Map<string, number>()
    for (const x of mine) usedItems.set(x.itemCode, (usedItems.get(x.itemCode) ?? 0) + 1)
    // cartões: espalha pelos itens (no máximo 3 por item numa rodada, se houver alternativa)
    const pool = cards.filter((c) => disciplineOf(c.itemCode) === d)
    for (const c of shuffle(pool, rnd)) {
      if (mine.length >= want) break
      if ((usedItems.get(c.itemCode) ?? 0) >= 3 && pool.length > want * 3) continue
      const it = cardQuestion(c, pool, rnd)
      if (!it) continue
      mine.push(it)
      usedItems.set(c.itemCode, (usedItems.get(c.itemCode) ?? 0) + 1)
    }
    out.push(...mine.sort((a, b) => a.itemCode.localeCompare(b.itemCode, 'pt', { numeric: true })))
  }
  return out
}

export type Breakdown = { key: string; n: number; correct: number; earned: number; max: number }
export type Grade = {
  earned: number; max: number; grade70: number; correct: number; answered: number; passCut: boolean
  byDiscipline: Breakdown[]; byItem: Breakdown[]
}

export function grade(items: TExamItem[], answers: number[]): Grade {
  const acc = (m: Map<string, Breakdown>, key: string, it: TExamItem, ok: boolean) => {
    const b = m.get(key) ?? { key, n: 0, correct: 0, earned: 0, max: 0 }
    b.n++; b.max += it.points
    if (ok) { b.correct++; b.earned += it.points }
    m.set(key, b)
  }
  const disc = new Map<string, Breakdown>()
  const item = new Map<string, Breakdown>()
  let earned = 0, max = 0, correct = 0, answered = 0
  items.forEach((it, i) => {
    const a = answers[i] ?? -1
    const ok = a === it.answer
    max += it.points
    if (a >= 0) answered++
    if (ok) { earned += it.points; correct++ }
    acc(disc, disciplineOf(it.itemCode), it, ok)
    acc(item, it.itemCode, it, ok)
  })
  const grade70 = max ? Math.round((earned / max) * SCALE * 10) / 10 : 0
  const sortKey = (a: Breakdown, b: Breakdown) => a.key.localeCompare(b.key, 'pt', { numeric: true })
  return { earned: Math.round(earned * 10) / 10, max: Math.round(max * 10) / 10, grade70, correct, answered, passCut: grade70 >= CUT, byDiscipline: [...disc.values()].sort(sortKey), byItem: [...item.values()].sort(sortKey) }
}

export const fmtPts = (n: number) => n.toFixed(1).replace('.', ',')
