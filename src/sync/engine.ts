import { db } from '../data/db'
import { getDevice, saveDevice } from '../data/device'
import { canonicalStringify, gitBlobSha } from './canonical'
import { rowsToApply, type SyncRow } from './merge'
import { RESET_PATH, SYNC_TABLES, parseShardPath, shardOf, shardPath } from './shards'
import { takeSnapshot } from '../data/backup'
import type { FileChange, RemoteStore } from './github'
import { TABLE_SCHEMAS, type TableName } from '../schemas/entities'
import { TABLE_LABELS } from '../lib/labels'

/** Confere o que chegou do GitHub antes de gravar (TD-18). Qualquer problema aborta a rodada sem alterar nada. */
export function validateRemote(table: TableName, text: string): SyncRow[] {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error(`Dados recebidos de "${TABLE_LABELS[table]}" estão corrompidos. Nada foi alterado.`)
  }
  if (!Array.isArray(raw)) throw new Error(`Dados recebidos de "${TABLE_LABELS[table]}" em formato inesperado. Nada foi alterado.`)
  const schema = TABLE_SCHEMAS[table]
  return raw.map((r, i) => {
    const p = schema.safeParse(r)
    if (!p.success) throw new Error(`Registro inválido recebido em "${TABLE_LABELS[table]}" (nº ${i + 1}). Nada foi alterado.`)
    return { ...(r as object), ...(p.data as object) } as SyncRow
  })
}

export async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i]!)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

export type SyncResult = { pulled: number; pushedFiles: number; commit?: string }

/** Enquanto aplica dados vindos do GitHub, as alterações não disparam novo envio. */
export const syncState = { applyingRemote: false }

const MAX_ATTEMPTS = 3

type LocalFile = { content: string; sha: string }
/** Evita reserializar arquivos grandes (resumos/imagens) a cada rodada: só recalcula o que mudou. */
const shardCache = new Map<string, { sig: string } & LocalFile>()

async function localFiles(): Promise<Map<string, LocalFile>> {
  const files = new Map<string, LocalFile>()
  for (const table of SYNC_TABLES) {
    const rows = (await db.table_(table).toArray()) as SyncRow[]
    const groups = new Map<string, SyncRow[]>()
    for (const r of rows) {
      const k = shardOf(table, r)
      const g = groups.get(k)
      if (g) g.push(r)
      else groups.set(k, [r])
    }
    for (const [shard, list] of groups) {
      list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      const path = shardPath(table, shard)
      let max = ''
      for (const r of list) if (r.updatedAt > max) max = r.updatedAt
      const sig = `${db.name}|${list.length}|${max}|${list[0]!.id}|${list.at(-1)!.id}`
      const hit = shardCache.get(path)
      if (hit && hit.sig === sig) {
        files.set(path, hit)
        continue
      }
      const content = canonicalStringify(list) + '\n'
      const entry = { sig, content, sha: await gitBlobSha(content) }
      shardCache.set(path, entry)
      files.set(path, entry)
    }
  }
  return files
}

/**
 * Uma rodada de sincronização:
 * 1) lê o que mudou no GitHub e junta (vale a alteração mais recente de cada registro);
 * 2) envia, num único commit, os arquivos que ficaram diferentes.
 * Se outro aparelho gravou no meio do caminho, repete (até 3 vezes).
 */
export async function syncOnce(remote: RemoteStore, now = () => new Date().toISOString()): Promise<SyncResult> {
  let pulled = 0
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const device = await getDevice()
    const force = !!device.forcePush
    const head = await remote.getHead()
    const allEntries = await remote.listFiles(head.treeSha)
    const remoteEntries = allEntries.filter((e) => parseShardPath(e.path))
    const remoteMap = new Map(remoteEntries.map((e) => [e.path, e.sha]))
    let seen = { ...device.seen }
    let resetId = device.resetId

    // Outro aparelho restaurou um backup: este aparelho adota os dados do GitHub (com cópia local antes).
    const resetEntry = allEntries.find((e) => e.path === RESET_PATH)
    if (!force && resetEntry) {
      const remoteReset = (JSON.parse(await remote.readBlob(resetEntry.sha)) as { resetId: string }).resetId
      if (resetId && resetId !== remoteReset) {
        await takeSnapshot('antes de receber dados substituídos por outro aparelho')
        syncState.applyingRemote = true
        try {
          await db.transaction('rw', SYNC_TABLES.map((t) => db.table_(t)), async () => {
            for (const t of SYNC_TABLES) await db.table_(t).clear()
          })
        } finally {
          syncState.applyingRemote = false
        }
        seen = {}
      }
      resetId = remoteReset
    } else if (!resetEntry) {
      resetId = resetId ?? 'inicial' // já sincronizou antes de qualquer restauração
    }

    // 1) Receber
    if (!force) {
      const byTable = new Map<TableName, SyncRow[]>()
      // baixa até 8 arquivos ao mesmo tempo (a 1ª sincronização de um aparelho traz ~150 arquivos)
      const pending = remoteEntries.filter((e) => seen[e.path] !== e.sha)
      const texts = await mapLimit(pending, 8, (e) => remote.readBlob(e.sha))
      pending.forEach((e, k) => {
        const parsed = parseShardPath(e.path)!
        const rows = validateRemote(parsed.table, texts[k]!)
        const list = byTable.get(parsed.table) ?? []
        list.push(...rows)
        byTable.set(parsed.table, list)
      })
      if (byTable.size) {
        syncState.applyingRemote = true
        try {
          await db.transaction('rw', SYNC_TABLES.map((t) => db.table_(t)), async () => {
            for (const [table, rows] of byTable) {
              const t = db.table_(table)
              const local = new Map(((await t.bulkGet(rows.map((r) => r.id))).filter(Boolean) as SyncRow[]).map((r) => [r.id, r]))
              const apply = rowsToApply(local, rows)
              if (apply.length) await t.bulkPut(apply)
              pulled += apply.length
            }
          })
        } finally {
          syncState.applyingRemote = false
        }
      }
    }

    // 2) Enviar
    const files = await localFiles()
    const changes: FileChange[] = []
    const newSeen: Record<string, string> = {}
    for (const [path, { content, sha }] of files) {
      newSeen[path] = sha
      if (remoteMap.get(path) !== sha) changes.push({ path, content })
    }
    if (force) {
      for (const path of remoteMap.keys()) if (!files.has(path)) changes.push({ path, content: null })
      resetId = crypto.randomUUID()
      changes.push({ path: RESET_PATH, content: canonicalStringify({ resetId, at: now() }) + '\n' })
    }
    // Arquivos remotos que este aparelho não tem localmente continuam conhecidos (sem forcePush, nada é apagado).
    if (!force) for (const [path, sha] of remoteMap) if (!files.has(path)) newSeen[path] = sha

    if (!changes.length) {
      await saveDevice({ seen: newSeen, resetId, lastSyncAt: now(), lastError: undefined, forcePush: false })
      return { pulled, pushedFiles: 0, commit: head.commitSha }
    }
    const msg = `StudyPilot: sincronização (${device.deviceId.slice(0, 8)}) ${now()}`
    const result = await remote.commit(head, changes, msg)
    if (result === 'conflict') continue
    await saveDevice({ seen: newSeen, resetId, lastSyncAt: now(), lastError: undefined, forcePush: false })
    return { pulled, pushedFiles: changes.length, commit: result.commitSha }
  }
  throw new Error('Outro aparelho está sincronizando ao mesmo tempo. Tente de novo em instantes.')
}
