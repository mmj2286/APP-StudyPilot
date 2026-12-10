import { z } from 'zod'
import { getDevice, saveDevice } from './device'
import { db, SCHEMA_VERSION } from './db'
import { TABLE_NAMES, TABLE_SCHEMAS, STUDY_TABLES, type TableName } from '../schemas/entities'
import { saveMeta } from './settings'
import { TABLE_LABELS } from '../lib/labels'

export const BACKUP_APP_ID = 'studypilot'

export type BackupFile = {
  app: typeof BACKUP_APP_ID
  kind: 'backup'
  schemaVersion: number
  exportedAt: string
  tables: Record<TableName, unknown[]>
}

const Envelope = z.object({
  app: z.literal(BACKUP_APP_ID),
  kind: z.literal('backup'),
  schemaVersion: z.number().int().min(1),
  exportedAt: z.string(),
  tables: z.record(z.string(), z.array(z.unknown())),
})

/** Lê todas as tabelas (exceto snapshots) num objeto serializável. */
export async function collectData(): Promise<BackupFile> {
  const tables = {} as Record<TableName, unknown[]>
  for (const name of TABLE_NAMES) tables[name] = await db.table_(name).toArray()
  return { app: BACKUP_APP_ID, kind: 'backup', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), tables }
}

export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `studypilot-backup-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`
}

/** Gera o JSON do backup e registra a data da exportação. */
export async function exportBackup(): Promise<{ fileName: string; json: string }> {
  const data = await collectData()
  await saveMeta({ lastExportAt: data.exportedAt })
  data.tables.meta = await db.meta.toArray()
  return { fileName: backupFileName(new Date(data.exportedAt)), json: JSON.stringify(data) }
}

export type ValidationResult =
  | { ok: true; data: BackupFile; counts: Record<string, number> }
  | { ok: false; error: string }

/** Valida o arquivo inteiro antes de qualquer alteração (RF-12). */
export function validateBackup(text: string): ValidationResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' }
  }
  const env = Envelope.safeParse(raw)
  if (!env.success) return { ok: false, error: 'Este arquivo não é um backup do StudyPilot.' }
  if (env.data.schemaVersion > SCHEMA_VERSION)
    return { ok: false, error: 'Backup feito numa versão mais nova do app. Atualize o app antes de restaurar.' }
  const tables = {} as Record<TableName, unknown[]>
  const counts: Record<string, number> = {}
  for (const name of TABLE_NAMES) {
    const rows = env.data.tables[name] ?? []
    const schema = TABLE_SCHEMAS[name]
    for (let i = 0; i < rows.length; i++) {
      const r = schema.safeParse(rows[i])
      if (!r.success) return { ok: false, error: `Registro inválido em "${TABLE_LABELS[name]}" (linha ${i + 1}). Nada foi alterado.` }
      rows[i] = r.data
    }
    tables[name] = rows
    counts[name] = rows.length
  }
  return { ok: true, data: { ...env.data, kind: 'backup', app: BACKUP_APP_ID, tables }, counts }
}

const MAX_SNAPSHOTS = 3

/** Guarda uma cópia do estado atual no próprio aparelho (antes de restaurar/migrar). */
export async function takeSnapshot(reason: string): Promise<string> {
  const data = await collectData()
  const id = crypto.randomUUID()
  await db.snapshots.put({ id, createdAt: data.exportedAt, reason, data: JSON.stringify(data) })
  const all = await db.snapshots.orderBy('createdAt').toArray()
  for (const old of all.slice(0, Math.max(0, all.length - MAX_SNAPSHOTS))) await db.snapshots.delete(old.id)
  return id
}

/** Substitui todos os dados pelos do backup (já validado), numa única transação. */
export async function restoreBackup(data: BackupFile): Promise<void> {
  await takeSnapshot('antes de restaurar backup')
  // Com sincronização ativa, o próximo envio substitui os dados do GitHub pelos restaurados.
  const device = await getDevice()
  if (device.sync?.enabled) await saveDevice({ forcePush: true })
  const tables = TABLE_NAMES.map((n) => db.table_(n))
  await db.transaction('rw', tables, async () => {
    for (const name of TABLE_NAMES) {
      const t = db.table_(name)
      await t.clear()
      const rows = (data.tables[name] ?? []) as { id: string }[]
      if (rows.length) await t.bulkPut(rows as never[])
    }
  })
  await saveMeta({ lastImportAt: new Date().toISOString() })
}

export async function listSnapshots() {
  return (await db.snapshots.orderBy('createdAt').reverse().toArray()).map(({ id, createdAt, reason }) => ({ id, createdAt, reason }))
}

/** Volta ao estado guardado num snapshot (desfazer restauração). */
export async function restoreSnapshot(id: string): Promise<void> {
  const snap = await db.snapshots.get(id)
  if (!snap) throw new Error('Cópia não encontrada.')
  const v = validateBackup(snap.data)
  if (!v.ok) throw new Error(v.error)
  await restoreBackup(v.data)
}

export async function countStudyRecords(): Promise<number> {
  let n = 0
  for (const t of STUDY_TABLES) n += await db.table_(t).count()
  return n
}
