/**
 * Simulados (RF-08, TD-30): montagem, questões geradas de cartões e correção. Funções puras.
 * Formato de referência: provas PSCPP 2008/2011/2012 — objetiva, 5 opções, 0–70 pontos, eliminado abaixo de 35, 4 h.
 */
import { disciplineOf } from './session'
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

/**
 * Só cartões com pergunta completa (termina em "?") e resposta numérica única ("15 dias", "2,5 L", "95%") viram questão:
 * as opções erradas são números da MESMA grandeza — de outros cartões do item/matéria com a mesma unidade, ou variações
 * do próprio valor — e ficam em ordem crescente, como na prova. Cartões de texto livre não viram questão (as opções
 * ficariam desconexas); para eles existe o banco de questões inéditas.
 */
const NUM_RE = /^\s*(até |cerca de |pelo menos |no mínimo |no máximo |aprox\. )?(\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:,\d+)?)\s*(%|°|[a-zA-Zçãéêíóú]+(?:\s[a-zA-Zçãéêíóú]+){0,2})?\.?\s*$/

export function numericAnswer(back: string): { prefix: string; value: number; unit: string } | null {
  const first = clean(back.split(/\n/)[0] ?? '')
  if (first.length > 40) return null
  const m = NUM_RE.exec(first)
  if (!m) return null
  const value = Number(m[2]!.replace(/\./g, '').replace(',', '.'))
  if (!Number.isFinite(value) || value <= 0) return null
  return { prefix: m[1] ?? '', value, unit: (m[3] ?? '').trim() }
}

const fmtNum = (v: number) => (Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }))
const show = (prefix: string, v: number, unit: string) => `${prefix}${fmtNum(v)}${unit ? (unit === '%' || unit === '°' ? unit : ` ${unit}`) : ''}`

export function cardAnswer(c: ExamCard): { stem: string; answer: string } | null {
  if (c.type !== 'qa' && c.type !== 'number') return null
  if (!clean(c.front).endsWith('?')) return null
  const n = numericAnswer(c.back)
  return n ? { stem: clean(c.front), answer: show(n.prefix, n.value, n.unit) } : null
}

/** Variações plausíveis de um valor (mesma ordem de grandeza, números "redondos"; percentuais até 100%). */
export function variants(v: number, unit = ''): number[] {
  const nice = (x: number) => {
    const step = v >= 1000 ? 100 : v >= 100 ? 10 : v >= 20 ? 5 : v >= 1 ? (Number.isInteger(v) ? 1 : 0.5) : 0.05
    return Math.round(Math.round(x / step) * step * 100) / 100
  }
  const steps = Number.isInteger(v) && v <= 12 ? [v - 2, v - 1, v + 1, v + 2, v + 3, v * 2] : [v * 0.5, v * 0.75, v * 1.25, v * 1.5, v * 2, v * 0.6]
  const max = unit === '%' ? 100 : Infinity
  return [...new Set(steps.map(nice))].filter((x) => x > 0 && x !== v && x <= max)
}

export function cardQuestion(c: ExamCard, pool: ExamCard[], rnd: () => number = Math.random): TExamItem | null {
  const me = cardAnswer(c)
  const n = numericAnswer(c.back)
  if (!me || !n) return null
  const sameUnit = (x: ExamCard) => {
    if (x.id === c.id) return null
    const o = numericAnswer(x.back)
    return o && o.unit.toLowerCase() === n.unit.toLowerCase() && o.value !== n.value && (n.unit !== '%' || o.value <= 100) ? o.value : null
  }
  const values = new Set<number>()
  const add = (list: number[]) => { for (const v of shuffle(list, rnd)) if (values.size < 4 && v !== n.value) values.add(v) }
  // 1) números reais do conteúdo, mesma unidade, mesmo item e depois mesma matéria (no máximo 2, para não virar "decoreba de lista")
  const real = (xs: ExamCard[]) => xs.map(sameUnit).filter((v): v is number => v !== null && v / n.value <= 6 && n.value / v <= 6)
  add(real(pool.filter((x) => x.itemCode === c.itemCode)).slice(0, 2))
  if (values.size < 2) add(real(pool.filter((x) => x.itemCode !== c.itemCode && disciplineOf(x.itemCode) === disciplineOf(c.itemCode))).slice(0, 2 - values.size))
  // 2) variações do próprio valor
  add(variants(n.value, n.unit))
  if (values.size < 4) return null
  const nums = [n.value, ...values].sort((a, b) => a - b)
  const options = nums.map((v) => show(n.prefix, v, n.unit))
  return {
    ref: c.id, from: 'cartao', itemCode: c.itemCode, kind: 'unica', stem: me.stem, options, answer: nums.indexOf(n.value),
    explanation: c.explanation ?? clean(c.back), points: 1, sourceLabel: c.source.locator,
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
 * Monta o simulado só com questões aprovadas do banco, por matéria (cards: mantido na assinatura, não usado).
 * itemsPerDiscipline = peso de cada matéria (itens do edital). Ordem final por matéria, como na prova.
 */
export type History = Map<string, { n: number; last: string }>

/** Embaralha as alternativas mantendo o gabarito (usado quando a questão já apareceu em simulado anterior). */
export function shuffleOptions(it: TExamItem, rnd: () => number = Math.random): TExamItem {
  const idx = shuffle([0, 1, 2, 3, 4], rnd)
  return { ...it, options: idx.map((i) => it.options[i]!), answer: idx.indexOf(it.answer) }
}

/** Histórico de uso das questões nos simulados anteriores: quantas vezes e quando por último. */
export function examHistory(sims: { items: { ref: string }[]; startedAt: string; deletedAt?: string }[]): History {
  const h: History = new Map()
  for (const s of sims) {
    if (s.deletedAt) continue
    for (const it of s.items) {
      const cur = h.get(it.ref)
      h.set(it.ref, { n: (cur?.n ?? 0) + 1, last: cur && cur.last > s.startedAt ? cur.last : s.startedAt })
    }
  }
  return h
}

/**
 * Monta o simulado só com questões aprovadas do banco, por matéria (cards: mantido na assinatura, não usado).
 * Sem repetição enquanto houver questão inédita na matéria (TD-32): primeiro as nunca usadas, depois as usadas
 * há mais tempo e menos vezes; questão repetida entra com as alternativas reordenadas.
 */
export function assemble(o: {
  bank: BankQ[]; cards: ExamCard[]; weights: Map<string, number>; disciplines: string[]; count: number; rnd?: () => number; history?: History
}): TExamItem[] {
  const rnd = o.rnd ?? Math.random
  const hist = o.history ?? new Map()
  const w = new Map([...o.weights].filter(([d]) => o.disciplines.includes(d)))
  const q = quotas(w, o.count)
  const bank = o.bank.filter((b) => b.validation === 'validado' && !b.deletedAt)
  const out: TExamItem[] = []
  const order = [...q.keys()].sort((a, b) => a.localeCompare(b, 'pt', { numeric: true }))
  for (const d of order) {
    const want = q.get(d) ?? 0
    const pool = shuffle(bank.filter((b) => disciplineOf(b.itemCode) === d), rnd)
    const use = (b: BankQ) => hist.get(`q:${b.id}`)
    pool.sort((a, b) => (use(a)?.n ?? 0) - (use(b)?.n ?? 0) || (use(a)?.last ?? '').localeCompare(use(b)?.last ?? ''))
    const mine: TExamItem[] = pool.slice(0, want).map((b) => (use(b) ? shuffleOptions(bankItem(b), rnd) : bankItem(b)))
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
