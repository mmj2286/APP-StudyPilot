import { db } from './db'
import { UserNote } from '../schemas/entities'
import type { TNote } from './summaries'
import { buildErrorBook, type ErrLog } from '../domain/errors'

/** Caderno de erros (RF-09): entradas derivadas do histórico + nota pessoal por cartão. */
export const ERROR_NOTES = 'caderno-de-erros'

export async function errorBook() {
  const logs = (await db.reviewLogs.toArray()) as unknown as ErrLog[]
  return buildErrorBook(logs)
}

export async function errorNotes(): Promise<Map<string, string>> {
  const rows = ((await db.userNotes.where('summaryId').equals(ERROR_NOTES).toArray()) as TNote[]).filter((n) => !n.deletedAt && n.kind === 'erro')
  return new Map(rows.map((n) => [n.sectionId ?? '', n.text]))
}

export async function saveErrorNote(cardId: string, text: string) {
  const id = `erro-${cardId}`
  const now = new Date().toISOString()
  const old = (await db.userNotes.get(id)) as TNote | undefined
  const clean = text.trim()
  await db.userNotes.put(UserNote.parse({
    ...old, id, summaryId: ERROR_NOTES, sectionId: cardId, kind: 'erro', text: clean,
    createdAt: old?.createdAt ?? now, updatedAt: now, deletedAt: clean ? undefined : now,
  }))
}
