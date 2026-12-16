import { db } from './db'
import { ReviewLog } from '../schemas/entities'
import { RipeamData, type RipeamEntry } from '../domain/ripeam'
import { pickForTraining } from '../domain/dimensions'
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

/** Conteúdo estruturado (TD-39): RIPEAM visual. Registros inválidos são ignorados (não quebram a tela). */
export async function listRipeam(): Promise<RipeamEntry[]> {
  const rows = (await db.contents.where('kind').equals('ripeam').toArray()) as unknown as { id: string; title: string; itemCode: string; data: unknown; source: { locator: string }; deletedAt?: string; validation?: string }[]
  const out: RipeamEntry[] = []
  for (const r of rows) {
    if (r.deletedAt || r.validation === 'rejeitado') continue
    const d = RipeamData.safeParse(r.data)
    if (d.success) out.push({ id: r.id, title: r.title, itemCode: r.itemCode, locator: r.source?.locator ?? '', d: d.data })
  }
  return out.sort((a, b) => a.d.rule.localeCompare(b.d.rule, 'pt', { numeric: true }) || a.title.localeCompare(b.title, 'pt'))
}

export const RIP_PREFIX = 'rip:'

/** Ordem do quiz: nunca vistas, erradas/chutadas, depois as vistas há mais tempo. */
export async function ripeamOrder(list: RipeamEntry[]): Promise<string[]> {
  const logs = (await db.reviewLogs.where('cardId').startsWith(RIP_PREFIX).toArray()) as unknown as { cardId: string; reviewedAt: string; rating: number; confidence?: number; deletedAt?: string }[]
  return pickForTraining(list.map((e) => RIP_PREFIX + e.id), logs.filter((l) => !l.deletedAt), list.length).map((x) => x.slice(RIP_PREFIX.length))
}

export async function logRipeam(entry: RipeamEntry, correct: boolean, ms: number, confidence?: number, given?: string) {
  const now = new Date().toISOString()
  const row = ReviewLog.parse({ id: uid('rl'), cardId: RIP_PREFIX + entry.id, reviewedAt: now, rating: correct ? 3 : 1, responseMs: ms, typedAnswer: given, stateBefore: 'ripeam', confidence, createdAt: now, updatedAt: now })
  await db.reviewLogs.put(row as never)
}
