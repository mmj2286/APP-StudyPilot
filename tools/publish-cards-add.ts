/**
 * Acrescenta cartões novos a seções de resumos (14/12/2026 — "testes das seções muito curtos").
 * Uso: npx tsx tools/publish-cards-add.ts <pasta do repositório de dados>
 * - Lê tools/out/cards-c/*.json no formato { summaryId, item?, cards: [{ s, t, f, b, e?, m?, item? }] }.
 * - Só ACRESCENTA: nunca arquiva nem altera cartões existentes, inclusive os que o usuário mexeu.
 * - Rodar de novo com o mesmo arquivo atualiza apenas cartões desta ferramenta ainda intocados.
 * - Os cartões chegam aprovados, porque foram conferidos contra o resumo (TD-25).
 */
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readTable, writeTable, type Row } from './dataRepo'

type C = { s: string; t: string; f: string; b: string; e?: string; m?: string; item?: string; tags?: string[] }
type File = { summaryId: string; item?: string; cards: C[] }
const [dataDir] = process.argv.slice(2)
if (!dataDir) { console.error('Uso: npx tsx tools/publish-cards-add.ts <pasta do repositório de dados>'); process.exit(1) }
try {
  execFileSync('git', ['-C', dataDir, 'fetch', '-q'])
  const behind = Number(execFileSync('git', ['-C', dataDir, 'rev-list', '--count', 'HEAD..@{u}']).toString().trim())
  if (behind > 0) { console.error(`O repositório de dados está ${behind} commit(s) atrás. Rode git pull antes de publicar.`); process.exit(1) }
} catch { /* sem remoto */ }
const now = new Date().toISOString()
const summaries = new Map(readTable(dataDir, 'summaries').map((s) => [s.id, s]))
const files = readdirSync('tools/out/cards-c').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`tools/out/cards-c/${f}`, 'utf8')) as File)
const existing = new Map(readTable(dataDir, 'cards').map((r) => [r.id, r]))
const fronts = new Set([...existing.values()].filter((r) => !r.deletedAt).map((r) => `${r.summarySectionId}|${String(r.front).trim().toLowerCase()}`))
let added = 0, updated = 0, kept = 0, dup = 0
for (const file of files) {
  const s = summaries.get(file.summaryId) as unknown as { id: string; title: string; itemCode: string; itemCodes: string[]; sourceFile: string; sections: { id: string; title: string }[] } | undefined
  if (!s) throw new Error(`Resumo inexistente: ${file.summaryId}`)
  for (const c of file.cards) {
    const sec = s.sections.find((x) => x.id === c.s)
    if (!sec) throw new Error(`${file.summaryId}: seção ${c.s} inexistente`)
    const item = c.item ?? file.item ?? s.itemCode ?? s.itemCodes[0]!
    const id = 'b2-' + createHash('sha1').update(`${s.id}|${c.s}|${c.f}`).digest('hex').slice(0, 14)
    const back = c.t === 'cloze' ? [...c.f.matchAll(/\{\{(.+?)\}\}/g)].map((m) => m[1]).join(' · ') : c.b
    const row: Row = {
      id, createdAt: now, updatedAt: now, importedAt: now, type: c.t, front: c.f.trim(), back: back.trim(), itemCode: item,
      explanation: c.e?.trim() || (c.t === 'cloze' && c.b ? c.b.trim() : undefined), mnemonic: c.m?.trim() || undefined,
      summarySectionId: `${s.id}#${c.s}`, source: { itemCode: item, locator: `${s.title} › ${sec.title}`.slice(0, 200), file: s.sourceFile },
      origin: 'gerado', validation: 'validado', tags: ['reescrito', 'lote-secao', ...(c.tags ?? [])], suspended: false,
    }
    const old = existing.get(id)
    if (!old) {
      if (fronts.has(`${row.summarySectionId}|${String(row.front).toLowerCase()}`)) { dup++; continue }
      existing.set(id, row); added++
    } else if (old.importedAt && old.updatedAt === old.importedAt && !old.deletedAt) { existing.set(id, { ...row, createdAt: old.createdAt }); updated++ }
    else kept++
  }
}
writeTable(dataDir, 'cards', [...existing.values()])
console.log(`cartões de seção: ${added} novos, ${updated} atualizados, ${kept} preservados, ${dup} repetidos ignorados.`)
