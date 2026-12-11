/**
 * Grava os RASCUNHOS de cartões (tools/out/cards.json) no repositório PRIVADO de dados.
 * Uso: npx tsx tools/publish-cards.ts tools/out/cards.json <pasta do clone do repositório de dados>
 * - Cartão que o usuário validou, editou ou rejeitou (updatedAt ≠ importedAt) nunca é alterado.
 * - Rascunho intocado é atualizado; rascunho que deixou de ser gerado é arquivado (deletedAt).
 */
import { readFileSync } from 'node:fs'
import { canonicalStringify } from '../src/sync/canonical'
import { readTable, writeTable, type Row } from './dataRepo'

type Gen = { id: string; type: string; front: string; back: string; itemCode: string; summarySectionId: string; tags: string[]; source: Record<string, string> }
const [genPath, dataDir] = process.argv.slice(2)
if (!genPath || !dataDir) {
  console.error('Uso: npx tsx tools/publish-cards.ts <cards.json> <pasta do repositório de dados>')
  process.exit(1)
}
const gen = (JSON.parse(readFileSync(genPath, 'utf8')) as { cards: Gen[] }).cards
const now = new Date().toISOString()
const existing = new Map(readTable(dataDir, 'cards').map((r) => [r.id, r]))
const untouched = (r: Row) => r.origin === 'gerado' && r.importedAt && r.updatedAt === r.importedAt
const strip = (r: Row) => canonicalStringify({ ...r, createdAt: 0, updatedAt: 0, importedAt: 0 })
let added = 0, updated = 0, kept = 0, archived = 0
const seen = new Set<string>()
for (const g of gen) {
  seen.add(g.id)
  const row: Row = { ...g, createdAt: now, updatedAt: now, importedAt: now, origin: 'gerado', validation: 'rascunho', suspended: false }
  const old = existing.get(g.id)
  if (!old) { existing.set(g.id, row); added++ }
  else if (untouched(old)) {
    if (strip({ ...old, deletedAt: undefined }) !== strip(row) || old.deletedAt) { existing.set(g.id, { ...row, createdAt: old.createdAt }); updated++ }
  } else kept++
}
for (const [id, old] of existing) {
  if (!seen.has(id) && untouched(old) && !old.deletedAt) { existing.set(id, { ...old, deletedAt: now, updatedAt: now, importedAt: now }); archived++ }
}
writeTable(dataDir, 'cards', [...existing.values()])
console.log(`cards: ${added} novos rascunhos, ${updated} atualizados, ${kept} preservados (validados/editados/rejeitados), ${archived} arquivados.`)
