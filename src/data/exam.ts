import { db } from './db'
import { ReviewLog, Question, Simulation } from '../schemas/entities'
import { listCards } from './cards'
import { listBibItems } from './library'
import { masteryAll } from './mastery'
import { assemble, examHistory, grade, FULL_COUNT, FULL_MINUTES, type BankQ, type ExamCard, type TExamItem } from '../domain/exam'
import { disciplineOf } from '../domain/session'
import type { z } from 'zod'

/** Banco de questões e simulados (RF-06, RF-08, TD-30). */
export type TQuestion = z.infer<typeof Question>
export type TSimulation = z.infer<typeof Simulation>
const iso = () => new Date().toISOString()
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export async function listQuestions(): Promise<TQuestion[]> {
  return ((await db.questions.toArray()) as TQuestion[]).filter((q) => !q.deletedAt)
}
export async function getQuestion(id: string) {
  return (await db.questions.get(id)) as TQuestion | undefined
}
export async function saveQuestion(q: TQuestion): Promise<TQuestion> {
  const row = Question.parse({ ...q, updatedAt: iso() })
  await db.questions.put(row)
  return row
}
export const setQuestionValidation = (q: TQuestion, validation: TQuestion['validation']) => saveQuestion({ ...q, validation })

/** Peso de cada matéria = quantos itens do edital ela tem. */
export async function disciplineWeights(): Promise<Map<string, number>> {
  const w = new Map<string, number>()
  let codes = (await listBibItems()).map((b) => b.itemCode)
  if (!codes.length) codes = [...new Set((await listCards()).map((c) => c.itemCode))] // sem edital importado: itens com cartões
  for (const c of codes) w.set(disciplineOf(c), (w.get(disciplineOf(c)) ?? 0) + 1)
  return w
}

export type Readiness = { discipline: string; name: string; items: number; ready: number; pct: number; bank: number; fromCards: number }
/** Prontidão por matéria: % dos itens em "Em consolidação" ou "Dominado"; questões aprovadas no banco. */
export async function readiness(): Promise<Readiness[]> {
  const [m, ds, qs] = await Promise.all([masteryAll(), db.disciplines.toArray(), listQuestions()])
  const names = new Map(ds.filter((d) => !d.deletedAt).map((d) => [d.code as string, d.name as string]))
  const by = new Map<string, Readiness>()
  for (const it of m.list) {
    const d = disciplineOf(it.itemCode)
    const r = by.get(d) ?? { discipline: d, name: names.get(d) ?? d, items: 0, ready: 0, pct: 0, bank: 0, fromCards: 0 }
    r.items++
    if (it.level === 'consolidacao' || it.level === 'dominado') r.ready++
    by.set(d, r)
  }
  for (const q of qs) if (q.validation === 'validado') { const r = by.get(disciplineOf(q.itemCode)); if (r) r.bank++ }
  return [...by.values()].map((r) => ({ ...r, pct: r.items ? r.ready / r.items : 0 })).sort((a, b) => a.discipline.localeCompare(b.discipline, 'pt', { numeric: true }))
}

export async function listSimulations(): Promise<TSimulation[]> {
  return ((await db.simulations.toArray()) as TSimulation[]).filter((s) => !s.deletedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}
export async function getSimulation(id: string) {
  const s = (await db.simulations.get(id)) as TSimulation | undefined
  return s && !s.deletedAt ? s : undefined
}
async function putSim(s: TSimulation) {
  const row = Simulation.parse({ ...s, updatedAt: iso() })
  await db.simulations.put(row)
  return row
}

export async function createSimulation(cfg: { mode: 'completa' | 'personalizado'; disciplines: string[]; count: number; minutes: number }): Promise<TSimulation> {
  const [bank, cards, weights, sims] = await Promise.all([listQuestions(), listCards(), disciplineWeights(), listSimulations()])
  const count = cfg.mode === 'completa' ? FULL_COUNT : cfg.count
  const minutes = cfg.mode === 'completa' ? FULL_MINUTES : cfg.minutes
  const disciplines = cfg.mode === 'completa' ? [...weights.keys()] : cfg.disciplines
  const items = assemble({ bank: bank as unknown as BankQ[], cards: cards as unknown as ExamCard[], weights, disciplines, count, history: examHistory(sims) })
  if (!items.length) throw new Error('Ainda não há questões para estas matérias. Aprove questões em Estudar → Questões.')
  // prova menor que o pedido: o tempo acompanha a proporção (≈ 4 min por questão na prova completa)
  const realMinutes = items.length < count ? Math.max(5, Math.round((minutes * items.length) / count)) : minutes
  const now = new Date()
  return putSim({
    id: uid('sim'), createdAt: now.toISOString(), updatedAt: now.toISOString(), config: { mode: cfg.mode, disciplines, count: items.length, minutes: realMinutes },
    items, answers: items.map(() => -1), marked: items.map(() => false), startedAt: now.toISOString(), deadline: new Date(now.getTime() + realMinutes * 60_000).toISOString(),
  })
}

export async function answer(id: string, idx: number, choice: number) {
  const s = await getSimulation(id)
  if (!s || s.finishedAt) return
  const answers = [...s.answers]
  answers[idx] = answers[idx] === choice ? -1 : choice
  return putSim({ ...s, answers })
}
/** Confiança informada numa questão do simulado (0 = limpar). */
export async function setConfidence(id: string, idx: number, c: number) {
  const s = await getSimulation(id)
  if (!s || s.finishedAt) return
  const confidence = s.confidence?.length === s.items.length ? [...s.confidence] : s.items.map(() => 0)
  confidence[idx] = confidence[idx] === c ? 0 : c
  return putSim({ ...s, confidence })
}
export async function toggleMark(id: string, idx: number) {
  const s = await getSimulation(id)
  if (!s || s.finishedAt) return
  const marked = [...s.marked]
  marked[idx] = !marked[idx]
  return putSim({ ...s, marked })
}

/** Entrega: calcula a nota e registra cada questão no histórico (erros vão para o caderno). */
export async function finish(id: string) {
  const s = await getSimulation(id)
  if (!s || s.finishedAt) return s
  const now = new Date()
  const end = new Date(Math.min(now.getTime(), Date.parse(s.deadline)))
  const g = grade(s.items as TExamItem[], s.answers)
  const durationSec = Math.max(0, Math.round((end.getTime() - Date.parse(s.startedAt)) / 1000))
  const stamp = end.toISOString()
  const logs = s.items.map((it, i) => ReviewLog.parse({
    id: uid('lg'), cardId: it.ref, reviewedAt: stamp, rating: s.answers[i] === it.answer ? 3 : 1, responseMs: 0,
    typedAnswer: s.answers[i]! >= 0 ? `(${'abcde'[s.answers[i]!]}) ${it.options[s.answers[i]!]}` : '(em branco)', stateBefore: 'simulado', sessionId: s.id, createdAt: stamp, updatedAt: stamp,
    confidence: s.answers[i]! >= 0 && (s.confidence?.[i] ?? 0) > 0 ? s.confidence![i] : undefined,
  }))
  await db.transaction('rw', db.simulations, db.reviewLogs, async () => {
    await db.reviewLogs.bulkPut(logs)
    await putSim({ ...s, finishedAt: stamp, score: { earned: g.earned, max: g.max, grade70: g.grade70, correct: g.correct, answered: g.answered, durationSec } })
  })
  return getSimulation(id)
}

export async function discardSimulation(id: string) {
  const s = await getSimulation(id)
  if (s && !s.finishedAt) await putSim({ ...s, deletedAt: iso() })
}

/** Treino de questões do banco (refazer do caderno ou por item): registra como "questao". */
export async function logQuestion(q: TQuestion, choice: number, ms: number, confidence?: number) {
  const now = iso()
  await db.reviewLogs.put(ReviewLog.parse({
    id: uid('lg'), cardId: `q:${q.id}`, reviewedAt: now, rating: choice === q.answer ? 3 : 1, responseMs: Math.round(ms),
    typedAnswer: `(${'abcde'[choice]}) ${q.options[choice]}`, stateBefore: 'questao', createdAt: now, updatedAt: now, confidence: confidence || undefined,
  }))
}
