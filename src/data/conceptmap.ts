import { db } from './db'
import { ConceptData, buildMap, findGaps, norm, type ConceptEntry, type ConceptState, type Gaps, type Material } from '../domain/conceptmap'
import { pickForTraining } from '../domain/dimensions'
import type { MLog } from '../domain/mastery'
import { todayISO } from '../lib/dates'

export async function listConcepts(): Promise<ConceptEntry[]> {
  const rows = (await db.contents.where('kind').equals('conceito').toArray()) as unknown as { id: string; title: string; data: unknown; deletedAt?: string; validation?: string }[]
  const out: ConceptEntry[] = []
  for (const r of rows) {
    if (r.deletedAt || r.validation === 'rejeitado') continue
    const d = ConceptData.safeParse(r.data)
    if (d.success) out.push({ id: r.id, key: r.id.replace(/^ct-conceito-/, ''), title: r.title, d: d.data })
  }
  return out
}

export type ConceptMap = { states: Map<string, ConceptState>; gaps: Gaps; train: Map<string, { cards: string[]; questions: string[] }> }

/** Mapa de conhecimento (RF-19): estado de cada conceito pelas respostas a cartões e questões que tratam dele. */
export async function conceptMap(now = new Date()): Promise<ConceptMap> {
  const [list, cards, qs, logs] = await Promise.all([listConcepts(), db.cards.toArray(), db.questions.toArray(), db.reviewLogs.toArray()])
  const material: Material[] = []
  for (const c of cards as unknown as { id: string; itemCode: string; front: string; back: string; clozeText?: string; tags?: string[]; validation: string; suspended?: boolean; deletedAt?: string }[]) {
    if (c.deletedAt || c.suspended || c.validation !== 'validado') continue
    const rel = c.tags?.filter((t) => t.startsWith('conceito:')).map((t) => t.slice(9))
    material.push({ id: c.id, itemCode: c.itemCode, text: norm(` ${c.front} ${c.back} ${c.clozeText ?? ''} `), relations: rel?.length ? rel : undefined })
  }
  for (const q of qs as unknown as { id: string; itemCode: string; stem: string; statements?: string[]; options: string[]; validation: string; deletedAt?: string }[]) {
    if (q.deletedAt || q.validation !== 'validado') continue
    material.push({ id: `q:${q.id}`, itemCode: q.itemCode, text: norm(` ${q.stem} ${(q.statements ?? []).join(' ')} ${q.options.join(' ')} `) })
  }
  const mlogs: MLog[] = (logs as unknown as { cardId: string; reviewedAt: string; rating: number; confidence?: number; stateBefore: string; deletedAt?: string }[])
    .filter((l) => !l.deletedAt && l.stateBefore !== 'drill')
    .map((l) => ({ cardId: l.cardId, reviewedAt: l.reviewedAt, rating: l.rating, dayKey: todayISO(new Date(l.reviewedAt)), confidence: l.confidence }))
  const states = buildMap(list, material, mlogs, now)
  const train = new Map<string, { cards: string[]; questions: string[] }>()
  for (const [k, s] of states) {
    const order = pickForTraining(s.material, mlogs, s.material.length)
    train.set(k, { cards: order.filter((id) => !id.startsWith('q:')), questions: order.filter((id) => id.startsWith('q:')) })
  }
  return { states, gaps: findGaps(states), train }
}
