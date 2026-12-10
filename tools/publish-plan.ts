/**
 * Grava a planilha (já extraída) no repositório PRIVADO de dados, no formato da sincronização.
 * Uso: npx tsx tools/publish-plan.ts tools/out/plan-raw.json <pasta do clone do repositório de dados>
 * Depois: commit + push no repositório de dados. Os aparelhos recebem na próxima sincronização.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { buildFromRaw, mergeImport, type RawPlan, type Row } from '../src/domain/planImport'
import { TABLE_SCHEMAS, type TableName } from '../src/schemas/entities'
import { canonicalStringify } from '../src/sync/canonical'
import { shardOf, shardPath } from '../src/sync/shards'

const [rawPath, dataDir] = process.argv.slice(2)
if (!rawPath || !dataDir) {
  console.error('Uso: npx tsx tools/publish-plan.ts <plan-raw.json> <pasta do repositório de dados>')
  process.exit(1)
}

const raw = JSON.parse(readFileSync(rawPath, 'utf8')) as RawPlan
const now = new Date().toISOString()
const { tables, report } = buildFromRaw(raw, now)

for (const [table, incoming] of Object.entries(tables) as [TableName, Row[]][]) {
  const shard = shardOf(table, { id: '' })
  const file = join(dataDir, shardPath(table, shard))
  const existing: Row[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []
  const m = mergeImport(existing, incoming)
  const rows = m.rows.map((r) => {
    const p = TABLE_SCHEMAS[table].safeParse(r)
    if (!p.success) throw new Error(`Registro inválido em ${table} (${r.id}): ${p.error.message}`)
    return { ...r, ...(p.data as object) } as Row
  })
  rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, canonicalStringify(rows) + '\n')
  report.push(`${table}: ${m.added} novos, ${m.updated} atualizados, ${m.kept.length} preservados (editados no app)${m.kept.length ? ': ' + m.kept.join(', ') : ''}.`)
}
console.log(report.join('\n'))
