import { db } from './db'
import { StudySession } from '../schemas/entities'
import type { z } from 'zod'
import type { BlockKey } from '../domain/day'

export type TStudySession = z.infer<typeof StudySession>

export async function listSessions(): Promise<TStudySession[]> {
  return ((await db.studySessions.toArray()) as TStudySession[]).filter((s) => !s.deletedAt)
}

export async function addSession(s: { start: string; end: string; durationMin: number; block: BlockKey; itemCode?: string; planItemId?: string }) {
  const now = new Date().toISOString()
  const row = StudySession.parse({ id: `ss-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, createdAt: now, updatedAt: now, isExtra: s.block === 'extra', ...s })
  await db.studySessions.put(row)
  return row
}
