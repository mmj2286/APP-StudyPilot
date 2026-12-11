/** Leitura/gravação das tabelas no clone do repositório privado de dados (mesmo formato da sincronização). */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { TABLE_SCHEMAS, type TableName } from '../src/schemas/entities'
import { canonicalStringify } from '../src/sync/canonical'
import { SYNC_PREFIX, shardOf, shardPath } from '../src/sync/shards'

export type Row = Record<string, unknown> & { id: string; updatedAt?: string }

export function readTable(dataDir: string, table: TableName): Row[] {
  const dir = join(dataDir, SYNC_PREFIX, table)
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Row[])
}

/** Valida com Zod e grava, agrupando nos arquivos (shards) que o app espera. */
export function writeTable(dataDir: string, table: TableName, rows: Row[]) {
  const groups = new Map<string, Row[]>()
  for (const r of rows) {
    const p = TABLE_SCHEMAS[table].safeParse(r)
    if (!p.success) throw new Error(`Registro inválido em ${table} (${r.id}): ${p.error.message}`)
    const row = { ...r, ...(p.data as object) } as Row
    const k = shardOf(table, row as never)
    groups.set(k, [...(groups.get(k) ?? []), row])
  }
  for (const [shard, list] of groups) {
    list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    const file = join(dataDir, shardPath(table, shard))
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, canonicalStringify(list) + '\n')
  }
}
