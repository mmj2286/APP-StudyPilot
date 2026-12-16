import { db } from './db'
import { listCards, planOrder, statesMap, type TReviewLog } from './cards'
import { getSettings } from './settings'
import { errorBook } from './errors'
import { listBibItems } from './library'
import { ACTIVE_ID, listPlanItems } from './plan'
import { listSessions } from './sessions'
import { retrievability, scheduler, type SchedState } from '../domain/fsrs'
import { DEFAULT_CRITERIA, itemMastery, type ItemMastery, type MasteryCriteria, type MLog } from '../domain/mastery'
import { buildSmartQueue, type SmartEntry } from '../domain/smart'
import { applyDims, combineDims, pickForTraining, evalDim, isRelationalCard, isRelationalQuestion, memorizarDim, RELACIONAR, RESOLVER, type ItemDims } from '../domain/dimensions'
import { calibrate, confFlags, type Calibration } from '../domain/confidence'
import { todayISO } from '../lib/dates'

/** Domínio por item e revisão inteligente (TD-29): junta cartões, respostas, plano, leituras e caderno de erros. */

async function cardLogs(): Promise<TReviewLog[]> {
  return ((await db.reviewLogs.toArray()) as TReviewLog[]).filter((l) => !l.deletedAt && l.stateBefore !== 'drill')
}

async function studiedItems(): Promise<Set<string>> {
  const out = new Set<string>()
  const [plan, sessions, lidas, sums] = await Promise.all([
    listPlanItems(ACTIVE_ID), listSessions(), db.userNotes.where('kind').equals('lida').toArray(), db.summaries.toArray(),
  ])
  for (const p of plan) if (!p.deletedAt && p.itemCode && (p.status === 'concluido' || p.status === 'em_andamento')) out.add(p.itemCode)
  for (const s of sessions) if (s.itemCode) out.add(s.itemCode)
  const readSummaries = new Set(lidas.filter((n) => !n.deletedAt).map((n) => n.summaryId as string))
  for (const s of sums) if (readSummaries.has(s.id as string) && !s.deletedAt) out.add(s.itemCode as string)
  return out
}

export async function getCriteria(): Promise<MasteryCriteria> {
  return { ...DEFAULT_CRITERIA, ...((await getSettings()).mastery ?? {}) }
}

export type MasteryData = {
  list: ItemMastery[]; byItem: Map<string, ItemMastery>; titles: Map<string, string>; criteria: MasteryCriteria
  /** RF-15: 3 dimensões por item e os materiais para treinar cada uma */
  dims: Map<string, ItemDims>
  material: Map<string, { questions: string[]; relCards: string[]; relQuestions: string[] }>
}

export async function masteryAll(now = new Date()): Promise<MasteryData> {
  const [bib, cards, states, logs, studied, book, criteria, settings, questions] = await Promise.all([
    listBibItems(), listCards(), statesMap(), cardLogs(), studiedItems(), errorBook(), getCriteria(), getSettings(), db.questions.toArray(),
  ])
  const sch = scheduler(settings.desiredRetention)
  const usable = cards.filter((c) => c.validation === 'validado' && !c.suspended && !c.deletedAt)
  const itemOf = new Map(usable.map((c) => [c.id, c.itemCode]))
  const byItemCards = new Map<string, string[]>()
  for (const c of usable) byItemCards.set(c.itemCode, [...(byItemCards.get(c.itemCode) ?? []), c.id])
  const retention = new Map<string, number>()
  for (const c of usable) {
    const s = states.get(c.id)
    const r = retrievability(s && !s.deletedAt ? (s as unknown as SchedState) : undefined, now, sch)
    if (r !== undefined) retention.set(c.id, r)
  }
  const logsByItem = new Map<string, MLog[]>()
  for (const l of logs) {
    const it = itemOf.get(l.cardId)
    if (!it) continue
    logsByItem.set(it, [...(logsByItem.get(it) ?? []), { cardId: l.cardId, reviewedAt: l.reviewedAt, rating: l.rating, dayKey: todayISO(new Date(l.reviewedAt)), confidence: l.confidence }])
  }
  const recurByItem = new Map<string, number>()
  for (const e of book) {
    const it = itemOf.get(e.cardId)
    if (it && e.recurrent && e.status === 'aberto') recurByItem.set(it, (recurByItem.get(it) ?? 0) + 1)
  }
  // RF-15: questões (resolver) e material relacional (relacionar) por item
  const material = new Map<string, { questions: string[]; relCards: string[]; relQuestions: string[] }>()
  const mat = (code: string) => { let m = material.get(code); if (!m) material.set(code, (m = { questions: [], relCards: [], relQuestions: [] })); return m }
  for (const q of questions as { id: string; itemCode: string; kind: string; validation: string; deletedAt?: string }[]) {
    if (q.deletedAt || q.validation !== 'validado') continue
    mat(q.itemCode).questions.push(`q:${q.id}`)
    if (isRelationalQuestion(q)) mat(q.itemCode).relQuestions.push(`q:${q.id}`)
  }
  for (const c of usable) if (isRelationalCard(c)) mat(c.itemCode).relCards.push(c.id)
  const qItem = new Map<string, string>()
  for (const [code, m] of material) for (const id of m.questions) qItem.set(id, code)
  const allLogsByItem = new Map<string, MLog[]>(logsByItem)
  for (const l of logs) {
    const it = qItem.get(l.cardId)
    if (!it) continue
    allLogsByItem.set(it, [...(allLogsByItem.get(it) ?? []), { cardId: l.cardId, reviewedAt: l.reviewedAt, rating: l.rating, dayKey: todayISO(new Date(l.reviewedAt)), confidence: l.confidence }])
  }
  const codes = [...new Set([...bib.map((b) => b.itemCode), ...byItemCards.keys()])]
  const dims = new Map<string, ItemDims>()
  const list = codes.map((code) => {
    const m = itemMastery({
      itemCode: code, cardIds: byItemCards.get(code) ?? [], retention, logs: logsByItem.get(code) ?? [], studied: studied.has(code), openRecurrent: recurByItem.get(code) ?? 0,
    }, criteria)
    const mt = material.get(code) ?? { questions: [], relCards: [], relQuestions: [] }
    const il = allLogsByItem.get(code) ?? []
    const d = combineDims(code, {
      memorizar: memorizarDim(m),
      resolver: evalDim('resolver', new Set(mt.questions), il, now, RESOLVER),
      relacionar: evalDim('relacionar', new Set([...mt.relCards, ...mt.relQuestions]), il, now, RELACIONAR),
    })
    dims.set(code, d)
    return applyDims(m, d)
  })
  for (const [code, m] of material) {
    const il = allLogsByItem.get(code) ?? []
    m.questions = pickForTraining(m.questions, il, m.questions.length)
    m.relCards = pickForTraining(m.relCards, il, m.relCards.length)
    m.relQuestions = pickForTraining(m.relQuestions, il, m.relQuestions.length)
  }
  return { list, byItem: new Map(list.map((m) => [m.itemCode, m])), titles: new Map(bib.map((b) => [b.itemCode, b.title])), criteria, dims, material }
}

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

/** Fila da revisão inteligente, com o motivo de cada cartão. */
export async function smartQueue(now = new Date()): Promise<SmartEntry[]> {
  const [cards, states, settings, book, order, plan, mastery, logsToday, allLogs] = await Promise.all([
    listCards(), statesMap(), getSettings(), errorBook(), planOrder(), listPlanItems(ACTIVE_ID), masteryAll(now),
    db.reviewLogs.where('reviewedAt').aboveOrEqual(startOfToday()).toArray(), cardLogs(),
  ])
  const flags = confFlags(allLogs, now)
  const sch = scheduler(settings.desiredRetention)
  const retention = new Map<string, number>()
  for (const [id, s] of states) {
    const r = retrievability(s.deletedAt ? undefined : (s as unknown as SchedState), now, sch)
    if (r !== undefined) retention.set(id, r)
  }
  const upcoming = [...new Set(plan.filter((p) => !p.deletedAt && p.itemCode && p.status !== 'concluido').map((p) => p.itemCode!))]
  const newToday = (logsToday as TReviewLog[]).filter((l) => !l.deletedAt && l.stateBefore === 'new').length
  return buildSmartQueue({
    cards, states: states as never, now, retention,
    recurrentOpen: new Set(book.filter((e) => e.recurrent && e.status === 'aberto').map((e) => e.cardId)),
    illusion: flags.illusion, fragile: flags.fragile,
    levels: new Map(mastery.list.map((m) => [m.itemCode, m.level])),
    planOrder: order, upcoming, newLimitLeft: Math.max(0, settings.newCardsPerDay - newToday),
  })
}

/** Confiança × resultado (RF-14): quadrantes e calibração dos últimos `days` dias, geral e por matéria. */
export type ConfidenceReport = {
  all: Calibration
  byDisc: { disc: string; cal: Calibration }[]
  /** ids pendentes: cartões (para sessão) e questões (q:<id>, para o treino) */
  illusionCards: string[]; illusionQuestions: string[]
  fragileCards: string[]; fragileQuestions: string[]
  withoutConfidence: number
}
export async function confidenceReport(now = new Date(), days = 60): Promise<ConfidenceReport> {
  const [logs, cards, qs] = await Promise.all([cardLogs(), listCards(), db.questions.toArray()])
  const itemOf = new Map<string, string>(cards.filter((c) => !c.deletedAt && c.validation === 'validado' && !c.suspended).map((c) => [c.id, c.itemCode]))
  for (const q of qs as { id: string; itemCode: string; deletedAt?: string; validation: string }[]) if (!q.deletedAt && q.validation !== 'rejeitado') itemOf.set(`q:${q.id}`, q.itemCode)
  const known = logs.filter((l) => itemOf.has(l.cardId))
  const since = new Date(now.getTime() - days * 86400_000).toISOString()
  const recent = known.filter((l) => l.reviewedAt >= since)
  const byDisc = new Map<string, typeof recent>()
  for (const l of recent) {
    if (!l.confidence) continue
    const d = itemOf.get(l.cardId)!.split('-')[0]!
    byDisc.set(d, [...(byDisc.get(d) ?? []), l])
  }
  const flags = confFlags(known, now)
  const split = (set: Set<string>) => [...set].filter((id) => itemOf.has(id))
  const ill = split(flags.illusion), fra = split(flags.fragile)
  return {
    all: calibrate(recent),
    byDisc: [...byDisc].map(([disc, l]) => ({ disc, cal: calibrate(l) })),
    illusionCards: ill.filter((id) => !id.startsWith('q:')), illusionQuestions: ill.filter((id) => id.startsWith('q:')),
    fragileCards: fra.filter((id) => !id.startsWith('q:')), fragileQuestions: fra.filter((id) => id.startsWith('q:')),
    withoutConfidence: recent.filter((l) => !l.confidence).length,
  }
}
