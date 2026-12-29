import { db } from './db'
import { itemProgress, type Evidence, type ItemProg } from '../domain/planProgress'

/** Evidência por item da bibliografia (RF-22): seções lidas dos resumos do item e cartões respondidos. */
export async function evidenceByItem(): Promise<Map<string, Evidence & { unseen: string[] }>> {
  const [sums, cards, notes, logs] = await Promise.all([db.summaries.toArray(), db.cards.toArray(), db.userNotes.toArray(), db.reviewLogs.toArray()]) as unknown as [
    { id: string; itemCode: string; itemCodes?: string[]; sections: { id: string }[]; deletedAt?: string }[],
    { id: string; itemCode: string; validation: string; suspended?: boolean; deletedAt?: string; summarySectionId?: string }[],
    { kind: string; summaryId?: string; sectionId?: string; deletedAt?: string }[],
    { cardId: string; deletedAt?: string }[],
  ]
  const read = new Set(notes.filter((n) => n.kind === 'lida' && !n.deletedAt).map((n) => `${n.summaryId}#${n.sectionId}`))
  const seen = new Set(logs.filter((l) => !l.deletedAt).map((l) => l.cardId))
  const out = new Map<string, Evidence & { unseen: string[] }>()
  const get = (k: string) => { let e = out.get(k); if (!e) out.set(k, (e = { sections: 0, read: 0, cards: 0, seen: 0, unseen: [] })); return e }
  for (const s of sums) {
    if (s.deletedAt) continue
    const codes = new Set([s.itemCode, ...(s.itemCodes ?? [])])
    const r = s.sections.filter((x) => read.has(`${s.id}#${x.id}`)).length
    for (const c of codes) { const e = get(c); e.sections += s.sections.length; e.read += r }
  }
  // ordem dos cartões: pela seção do resumo (leitura → cartões na sequência)
  const ordered = cards.filter((c) => !c.deletedAt && !c.suspended && c.validation === 'validado')
    .sort((a, b) => (a.summarySectionId ?? '~').localeCompare(b.summarySectionId ?? '~', 'pt', { numeric: true }))
  for (const c of ordered) {
    const e = get(c.itemCode)
    e.cards++
    if (seen.has(c.id)) e.seen++
    else e.unseen.push(c.id)
  }
  return out
}

export type PlanProg = Map<string, ItemProg & { unseen: string[] }>
/** Progresso por item do plano (chave = id do item do plano). */
export function progressFor(items: { id: string; itemCode?: string; status: string }[], ev: Map<string, Evidence & { unseen: string[] }>): PlanProg {
  const m: PlanProg = new Map()
  for (const it of items) {
    const e = (it.itemCode && ev.get(it.itemCode)) || { sections: 0, read: 0, cards: 0, seen: 0, unseen: [] }
    m.set(it.id, { ...itemProgress(e, it.status), unseen: e.unseen })
  }
  return m
}
