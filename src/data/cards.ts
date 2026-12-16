import { db } from './db'
import { Card, CardState, ReviewLog } from '../schemas/entities'
import { capGrade } from '../domain/confidence'
import { getSettings } from './settings'
import { review, type Grade4, type SchedState } from '../domain/fsrs'
import { buildQueue } from '../domain/session'
import { listPlanItems, ACTIVE_ID } from './plan'
import type { z } from 'zod'

export type TCard = z.infer<typeof Card>
export type TCardState = z.infer<typeof CardState>
export type TReviewLog = z.infer<typeof ReviewLog>

const iso = () => new Date().toISOString()
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
export const stateId = (cardId: string) => `st-${cardId}`

export async function listCards(): Promise<TCard[]> {
  return ((await db.cards.toArray()) as TCard[]).filter((c) => !c.deletedAt)
}
export async function getCard(id: string) {
  return (await db.cards.get(id)) as TCard | undefined
}
export async function statesMap(): Promise<Map<string, TCardState>> {
  const rows = (await db.cardStates.toArray()) as TCardState[]
  return new Map(rows.filter((r) => !r.deletedAt).map((r) => [r.cardId, r]))
}

/** Salva (criando ou editando) com validação Zod; toda gravação define updatedAt (TD-16). */
export async function saveCard(input: Partial<TCard> & Pick<TCard, 'type' | 'front' | 'back' | 'itemCode' | 'source'>): Promise<TCard> {
  const now = iso()
  const old = input.id ? ((await db.cards.get(input.id)) as TCard | undefined) : undefined
  const row = Card.parse({
    origin: 'usuario', validation: 'validado', tags: [], suspended: false,
    ...old, ...input, id: input.id ?? uid('c'), createdAt: old?.createdAt ?? now, updatedAt: now,
  })
  await db.cards.put(row)
  return row
}
export const setValidation = async (c: TCard, validation: TCard['validation']) => saveCard({ ...c, validation })
export const setSuspended = async (c: TCard, suspended: boolean) => saveCard({ ...c, suspended })
export const deleteCard = async (c: TCard) => saveCard({ ...c, deletedAt: iso() })

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

/** Respostas que não são sessão de cartões: treino de legislação, simulado, treino de questões. */
export const NON_CARD_STATES = ['drill', 'simulado', 'questao']

/** Respostas de cartões desde a data (os treinos de legislação, stateBefore "drill", ficam de fora). */
export async function logsSince(sinceIso: string, withDrills = false): Promise<TReviewLog[]> {
  return ((await db.reviewLogs.where('reviewedAt').aboveOrEqual(sinceIso).toArray()) as TReviewLog[]).filter((l) => !l.deletedAt && (withDrills || !NON_CARD_STATES.includes(l.stateBefore)))
}

/** Ordem do plano ativo por item (para apresentar novos na ordem de estudo). */
export async function planOrder(): Promise<Map<string, number>> {
  const items = (await listPlanItems(ACTIVE_ID)).filter((i) => !i.deletedAt)
  return new Map(items.map((i, k) => [i.itemCode ?? '', k]))
}

export type StudyCounts = { due: number; fresh: number; freshLimitLeft: number; drafts: number; total: number; reviewedToday: number; newToday: number }

export async function studyCounts(): Promise<StudyCounts> {
  const [cards, states, settings, logs, order] = await Promise.all([listCards(), statesMap(), getSettings(), logsSince(startOfToday()), planOrder()])
  const newToday = logs.filter((l) => l.stateBefore === 'new').length
  const q = buildQueue({ cards, states, now: new Date(), newLimit: settings.newCardsPerDay, newDoneToday: newToday, planOrder: order })
  const freshAll = cards.filter((c) => c.validation === 'validado' && !c.suspended && (!states.get(c.id) || states.get(c.id)!.state === 'new')).length
  return {
    due: q.due.length, fresh: freshAll, freshLimitLeft: q.fresh.length, drafts: cards.filter((c) => c.validation === 'rascunho').length,
    total: cards.filter((c) => c.validation === 'validado').length, reviewedToday: logs.length, newToday,
  }
}

export async function sessionQueue(opts: { onlyDue?: boolean; itemCode?: string; cardIds?: string[] } = {}): Promise<string[]> {
  if (opts.cardIds) return opts.cardIds
  const [cards, states, settings, logs, order] = await Promise.all([listCards(), statesMap(), getSettings(), logsSince(startOfToday()), planOrder()])
  const q = buildQueue({
    cards, states, now: new Date(), newLimit: settings.newCardsPerDay, newDoneToday: logs.filter((l) => l.stateBefore === 'new').length,
    planOrder: order, onlyDue: opts.onlyDue, itemCode: opts.itemCode,
  })
  // revisões primeiro, novos intercalados a cada 3 revisões
  const out: string[] = []
  const due = [...q.due]
  const fresh = [...q.fresh]
  while (due.length || fresh.length) {
    out.push(...due.splice(0, 3))
    if (fresh.length) out.push(fresh.shift()!)
  }
  return out
}

/** Registra a resposta: novo estado FSRS + log (histórico nunca apagado). */
/** Dados para desfazer uma resposta (estado do cartão antes e o registro criado). */
export type UndoToken = { cardId: string; logId: string; before?: TCardState }

export async function recordReview(cardId: string, asked: Grade4, responseMs: number, sessionId: string, typedAnswer?: string, confidence?: number): Promise<{ next: SchedState; undo: UndoToken; grade: Grade4 }> {
  // RF-14: com "Chutei" a nota máxima é Difícil; com "Tenho dúvida", Bom
  const grade = capGrade(asked, confidence)
  const settings = await getSettings()
  const now = new Date()
  const old = (await db.cardStates.get(stateId(cardId))) as TCardState | undefined
  const before = old && !old.deletedAt ? old : undefined
  const next = review(before, grade, now, settings.desiredRetention)
  const nowIso = now.toISOString()
  const logId = uid('rl')
  await db.transaction('rw', db.cardStates, db.reviewLogs, async () => {
    await db.cardStates.put(CardState.parse({ ...next, id: stateId(cardId), cardId, createdAt: old?.createdAt ?? nowIso, updatedAt: nowIso }))
    await db.reviewLogs.put(ReviewLog.parse({
      id: logId, createdAt: nowIso, updatedAt: nowIso, cardId, reviewedAt: nowIso, rating: grade, responseMs: Math.round(responseMs),
      typedAnswer: typedAnswer || undefined, stateBefore: before?.state ?? 'new', sessionId, confidence: confidence || undefined,
    }))
  })
  return { next, undo: { cardId, logId, before }, grade }
}

/** Desfaz uma resposta: o cartão volta ao estado anterior e o registro é apagado logicamente (TD-16, sem apagar fisicamente). */
export async function undoReview(u: UndoToken): Promise<void> {
  const nowIso = iso()
  await db.transaction('rw', db.cardStates, db.reviewLogs, async () => {
    const log = (await db.reviewLogs.get(u.logId)) as TReviewLog | undefined
    if (log) await db.reviewLogs.put({ ...log, deletedAt: nowIso, updatedAt: nowIso })
    const cur = (await db.cardStates.get(stateId(u.cardId))) as TCardState | undefined
    if (u.before) await db.cardStates.put({ ...u.before, deletedAt: undefined, updatedAt: nowIso })
    else if (cur) await db.cardStates.put({ ...cur, deletedAt: nowIso, updatedAt: nowIso })
  })
}
