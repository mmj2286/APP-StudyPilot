import { db } from './db'
import { Summary, SummaryAsset, UserNote } from '../schemas/entities'
import type { z } from 'zod'

export type TSummary = z.infer<typeof Summary>
export type TAsset = z.infer<typeof SummaryAsset>
export type TNote = z.infer<typeof UserNote>

const iso = () => new Date().toISOString()

export async function summariesForItem(itemCode: string): Promise<TSummary[]> {
  const all = (await db.summaries.toArray()) as TSummary[]
  return all.filter((s) => !s.deletedAt && (s.itemCodes?.includes(itemCode) || s.itemCode === itemCode)).sort((a, b) => a.title.localeCompare(b.title))
}

export async function getSummary(id: string): Promise<TSummary | undefined> {
  return (await db.summaries.get(id)) as TSummary | undefined
}

export async function getAssets(ids: string[]): Promise<Map<string, TAsset>> {
  const rows = (await db.summaryAssets.bulkGet(ids)).filter(Boolean) as TAsset[]
  return new Map(rows.map((a) => [a.id, a]))
}

export async function notesFor(summaryId: string): Promise<TNote[]> {
  return ((await db.userNotes.where('summaryId').equals(summaryId).toArray()) as TNote[]).filter((n) => !n.deletedAt)
}

/** Seções lidas por resumo (para mostrar progresso na Biblioteca/Plano). */
export async function readCounts(): Promise<Map<string, number>> {
  const lidas = ((await db.userNotes.where('kind').equals('lida').toArray()) as TNote[]).filter((n) => !n.deletedAt)
  const m = new Map<string, number>()
  for (const n of lidas) m.set(n.summaryId, (m.get(n.summaryId) ?? 0) + 1)
  return m
}

async function putNote(n: Omit<TNote, 'createdAt' | 'updatedAt'> & { createdAt?: string }) {
  const now = iso()
  const old = (await db.userNotes.get(n.id)) as TNote | undefined
  await db.userNotes.put(UserNote.parse({ ...old, ...n, createdAt: old?.createdAt ?? n.createdAt ?? now, updatedAt: now }))
}

/** Marca/desmarca seção como lida (exclusão lógica para sincronizar corretamente). */
export async function setSectionRead(summaryId: string, sectionId: string, read: boolean) {
  await putNote({ id: `lida-${summaryId}-${sectionId}`, summaryId, sectionId, kind: 'lida', text: '', deletedAt: read ? undefined : iso() })
}

/** Posição de leitura sincronizada entre aparelhos (TD-33). */
export type SyncedPos = { s: string; r: number; at: string }
export async function getReadingPos(summaryId: string): Promise<SyncedPos | null> {
  const n = (await db.userNotes.get(`pos-${summaryId}`)) as TNote | undefined
  if (!n || n.deletedAt || n.kind !== 'posicao' || !n.sectionId) return null
  return { s: n.sectionId, r: Number(n.text) || 0, at: n.updatedAt }
}
export async function saveReadingPos(summaryId: string, s: string, r: number) {
  const old = (await db.userNotes.get(`pos-${summaryId}`)) as TNote | undefined
  if (old && !old.deletedAt && old.sectionId === s && Math.abs((Number(old.text) || 0) - r) < 0.01) return
  await putNote({ id: `pos-${summaryId}`, summaryId, sectionId: s, kind: 'posicao', text: r.toFixed(3), deletedAt: undefined })
}

const newId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export async function addHighlight(summaryId: string, sectionId: string, quote: string) {
  await putNote({ id: newId('dest'), summaryId, sectionId, kind: 'destaque', text: '', highlight: quote.trim().slice(0, 600) })
}
export async function addNote(summaryId: string, sectionId: string, text: string) {
  await putNote({ id: newId('nota'), summaryId, sectionId, kind: 'nota', text: text.trim() })
}
export async function removeNote(note: TNote) {
  await putNote({ ...note, deletedAt: iso() })
}

export type SearchHit = { summaryId: string; summaryTitle: string; itemCode: string; sectionId: string; sectionTitle: string; snippet: string }

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Busca em todos os resumos (sem acento/maiúsculas). */
export async function searchSummaries(term: string, limit = 40): Promise<SearchHit[]> {
  const t = norm(term.trim())
  if (t.length < 3) return []
  const out: SearchHit[] = []
  const all = ((await db.summaries.toArray()) as TSummary[]).filter((s) => !s.deletedAt)
  for (const s of all) {
    for (const sec of s.sections) {
      const hay = norm(sec.text)
      const i = hay.indexOf(t)
      const inTitle = norm(sec.title).includes(t)
      if (i < 0 && !inTitle) continue
      const at = Math.max(0, i)
      const start = Math.max(0, at - 60)
      const snippet = (start > 0 ? '…' : '') + sec.text.slice(start, at + t.length + 90) + '…'
      out.push({ summaryId: s.id, summaryTitle: s.title, itemCode: s.itemCode, sectionId: sec.id, sectionTitle: sec.title, snippet })
      if (out.length >= limit) return out
    }
  }
  return out
}
