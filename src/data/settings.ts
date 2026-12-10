import { db, SCHEMA_VERSION } from './db'
import { BackupMeta, Setting, type TBackupMeta, type TSetting } from '../schemas/entities'
import { PLAN_START } from '../lib/dates'

/** Padrões da constituição (art. 4º) e de specs/learning-methods.md. */
export const DEFAULT_SETTINGS: TSetting = {
  id: 'settings',
  hoursPerDay: 3,
  studyDays: [0, 1, 2, 3, 4, 5, 6],
  desiredRetention: 0.9,
  newCardsPerDay: 20,
  backupReminderDays: 7,
  planStartDate: PLAN_START,
  updatedAt: new Date(0).toISOString(),
}

export async function getSettings(): Promise<TSetting> {
  const row = await db.settings.get('settings')
  const parsed = row ? Setting.safeParse(row) : null
  return parsed?.success ? parsed.data : { ...DEFAULT_SETTINGS }
}

export async function saveSettings(patch: Partial<Omit<TSetting, 'id'>>): Promise<TSetting> {
  const next = Setting.parse({ ...(await getSettings()), ...patch, id: 'settings', updatedAt: new Date().toISOString() })
  await db.settings.put(next)
  return next
}

export async function getMeta(): Promise<TBackupMeta> {
  const row = await db.meta.get('meta')
  const parsed = row ? BackupMeta.safeParse(row) : null
  return parsed?.success ? parsed.data : { id: 'meta', schemaVersion: SCHEMA_VERSION }
}

export async function saveMeta(patch: Partial<Omit<TBackupMeta, 'id'>>) {
  const next = BackupMeta.parse({ ...(await getMeta()), ...patch, id: 'meta' })
  await db.meta.put(next)
  return next
}

/** Pede ao navegador que não apague os dados automaticamente (RNF-04). */
export async function requestPersistence(): Promise<'persistente' | 'nao_garantido' | 'indisponivel'> {
  if (!('storage' in navigator) || !navigator.storage?.persist) return 'indisponivel'
  if (await navigator.storage.persisted?.()) return 'persistente'
  return (await navigator.storage.persist()) ? 'persistente' : 'nao_garantido'
}
