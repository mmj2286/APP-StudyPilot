/**
 * Grava os resumos convertidos (tools/out/summaries.json) no repositório PRIVADO de dados.
 * Uso: npx tsx tools/publish-summaries.ts tools/out/summaries.json <pasta do clone do repositório de dados>
 * - Resumo com o mesmo conteúdo não muda; resumo alterado é substituído; resumo que sumiu da pasta é arquivado (deletedAt).
 * - Notas, destaques e seções lidas do usuário ficam em outra tabela e não são tocados.
 */
import { readFileSync } from 'node:fs'
import { canonicalStringify } from '../src/sync/canonical'
import { readTable, writeTable, type Row } from './dataRepo'

type Conv = {
  summaries: { id: string; file: string; itemCodes: string[]; title: string; sections: unknown[]; sourceHash: string; assetIds: string[] }[]
  assets: { id: string; mime: string; width: number; height: number; data: string }[]
  report: string[]
}

const [convPath, dataDir] = process.argv.slice(2)
if (!convPath || !dataDir) {
  console.error('Uso: npx tsx tools/publish-summaries.ts <summaries.json> <pasta do repositório de dados>')
  process.exit(1)
}
const conv = JSON.parse(readFileSync(convPath, 'utf8')) as Conv
const now = new Date().toISOString()
const PACK = 'resumos-' + now.slice(0, 10)
const strip = (r: Row) => canonicalStringify({ ...r, createdAt: 0, updatedAt: 0, importedAt: 0, extractedAt: 0, packVersion: 0, deletedAt: 0 })

function merge(existing: Row[], incoming: Row[]) {
  const byId = new Map(existing.map((r) => [r.id, r]))
  const seen = new Set<string>()
  let added = 0, updated = 0, archived = 0
  for (const r of incoming) {
    seen.add(r.id)
    const old = byId.get(r.id)
    if (!old) { byId.set(r.id, r); added++ }
    else if (strip(old) !== strip(r) || old.deletedAt) { byId.set(r.id, { ...r, createdAt: old.createdAt }); updated++ }
  }
  for (const [id, old] of byId) if (!seen.has(id) && !old.deletedAt) { byId.set(id, { ...old, deletedAt: now, updatedAt: now }); archived++ }
  return { rows: [...byId.values()], added, updated, archived }
}

const stamp = { createdAt: now, updatedAt: now, importedAt: now }
const summaries: Row[] = conv.summaries.map((s) => ({
  id: s.id, ...stamp, itemCode: s.itemCodes[0]!, itemCodes: s.itemCodes, title: s.title, sections: s.sections, assetIds: s.assetIds,
  sourceFile: s.file, sourceHash: s.sourceHash, extractedAt: now, packVersion: PACK,
}))
const ownerOf = new Map<string, string>()
for (const s of conv.summaries) for (const a of s.assetIds) if (!ownerOf.has(a)) ownerOf.set(a, s.itemCodes[0]!)
const assets: Row[] = conv.assets.map((a) => ({ id: a.id, ...stamp, itemCode: ownerOf.get(a.id) ?? 'geral', mime: a.mime, width: a.width, height: a.height, data: a.data }))

const out: string[] = [...conv.report]
for (const [table, rows] of [['summaries', summaries], ['summaryAssets', assets]] as const) {
  const m = merge(readTable(dataDir, table), rows)
  writeTable(dataDir, table, m.rows)
  out.push(`${table}: ${m.added} novos, ${m.updated} atualizados, ${m.archived} arquivados.`)
}
console.log(out.join('\n'))
