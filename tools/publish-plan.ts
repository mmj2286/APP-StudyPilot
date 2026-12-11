/**
 * Grava a planilha (já extraída) no repositório PRIVADO de dados, no formato da sincronização.
 * Uso: npx tsx tools/publish-plan.ts tools/out/plan-raw.json <pasta do clone do repositório de dados>
 * Depois: commit + push no repositório de dados. Os aparelhos recebem na próxima sincronização.
 */
import { readFileSync } from 'node:fs'
import { buildFromRaw, mergeImport, type RawPlan, type Row } from '../src/domain/planImport'
import type { TableName } from '../src/schemas/entities'
import { readTable, writeTable } from './dataRepo'

const [rawPath, dataDir] = process.argv.slice(2)
if (!rawPath || !dataDir) {
  console.error('Uso: npx tsx tools/publish-plan.ts <plan-raw.json> <pasta do repositório de dados>')
  process.exit(1)
}

const raw = JSON.parse(readFileSync(rawPath, 'utf8')) as RawPlan
const { tables, report } = buildFromRaw(raw, new Date().toISOString())

for (const [table, incoming] of Object.entries(tables) as [TableName, Row[]][]) {
  const m = mergeImport(readTable(dataDir, table) as Row[], incoming)
  writeTable(dataDir, table, m.rows)
  report.push(`${table}: ${m.added} novos, ${m.updated} atualizados, ${m.kept.length} preservados (editados no app)${m.kept.length ? ': ' + m.kept.join(', ') : ''}.`)
}
console.log(report.join('\n'))
