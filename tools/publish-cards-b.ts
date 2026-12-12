/**
 * Publica os cartões REESCRITOS (tools/out/cards-b/<resumo>.json) como rascunhos no repositório privado.
 * Uso: npx tsx tools/publish-cards-b.ts <pasta do repositório de dados> [--arquivar-antigos]
 * - Formato de cada arquivo: { summaryId, item?, cards: [{ s, t, f, b, e?, m?, item?, tags? }] }
 * - Rascunho intocado é atualizado; cartão que o usuário validou/editou/rejeitou é preservado.
 * - Só arquiva cartões "b-" dos resumos presentes nesta rodada (lotes não apagam lotes anteriores).
 * - Recusa publicar se o repositório de dados estiver atrás do remoto (o app sincroniza nele).
 * - --arquivar-antigos: arquiva os rascunhos "g-" da 1ª geração e os testes do usuário (estados e respostas).
 */
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { canonicalStringify } from '../src/sync/canonical'
import { readTable, writeTable, type Row } from './dataRepo'

type B = { s: string; t: string; f: string; b: string; e?: string; m?: string; v?: string; item?: string; tags?: string[] }
type File = { summaryId: string; item?: string; cards: B[] }
const [dataDir, flag] = process.argv.slice(2)
if (!dataDir) { console.error('Uso: npx tsx tools/publish-cards-b.ts <pasta do repositório de dados> [--arquivar-antigos]'); process.exit(1) }
// o app sincroniza neste mesmo repositório: publicar só sobre a versão mais recente, para não perder validações
try {
  execFileSync('git', ['-C', dataDir, 'fetch', '-q'])
  const behind = Number(execFileSync('git', ['-C', dataDir, 'rev-list', '--count', 'HEAD..@{u}']).toString().trim())
  if (behind > 0) { console.error(`O repositório de dados está ${behind} commit(s) atrás (sincronizações do app). Rode git pull antes de publicar.`); process.exit(1) }
} catch { /* sem git/remoto (testes locais) */ }
const now = new Date().toISOString()
// --aprovados: publica já aprovados (decisão do usuário, TD-25); sem a opção, chegam como rascunho
const APPROVED = process.argv.includes('--aprovados')
const summaries = new Map(JSON.parse(readFileSync('tools/out/summaries.json', 'utf8')).summaries.map((s: { id: string }) => [s.id, s]))
const files = readdirSync('tools/out/cards-b').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`tools/out/cards-b/${f}`, 'utf8')) as File)

const existing = new Map(readTable(dataDir, 'cards').map((r) => [r.id, r]))
// intocado = nunca mexido pelo usuário; arquivamento feito pela ferramenta (deletedAt === updatedAt, ainda rascunho) também conta
const untouched = (r: Row) => !!r.importedAt && (r.updatedAt === r.importedAt || (!!r.deletedAt && r.deletedAt === r.updatedAt && r.validation === 'rascunho' && r.origin === 'gerado'))
const strip = (r: Row) => canonicalStringify({ ...r, createdAt: 0, updatedAt: 0, importedAt: 0, deletedAt: 0 })
let added = 0, updated = 0, kept = 0, enriched = 0, archived = 0, oldArchived = 0
const seen = new Set<string>()
const inRun = new Set(files.map((f) => f.summaryId))

for (const file of files) {
  const s = summaries.get(file.summaryId) as { id: string; title: string; itemCode: string; sourceFile: string; sections: { id: string; title: string }[] } | undefined
  if (!s) throw new Error(`Resumo inexistente: ${file.summaryId}`)
  for (const c of file.cards) {
    const sec = s.sections.find((x) => x.id === c.s)!
    const item = c.item ?? file.item ?? s.itemCode ?? (s as unknown as { itemCodes: string[] }).itemCodes[0]!
    const id = 'b-' + createHash('sha1').update(`${s.id}|${c.s}|${c.f}`).digest('hex').slice(0, 14)
    seen.add(id)
    const back = c.t === 'cloze' ? [...c.f.matchAll(/\{\{(.+?)\}\}/g)].map((m) => m[1]).join(' · ') : c.b
    const row: Row = {
      id, createdAt: now, updatedAt: now, importedAt: now, type: c.t, front: c.f.trim(), back: back.trim(), itemCode: item,
      explanation: c.e?.trim() || (c.t === 'cloze' && c.b ? c.b.trim() : undefined), mnemonic: c.m?.trim() || undefined, visual: c.v?.trim() || undefined,
      summarySectionId: `${s.id}#${c.s}`, source: { itemCode: item, locator: `${s.title} › ${sec.title}`.slice(0, 200), file: s.sourceFile },
      origin: 'gerado', validation: APPROVED ? 'validado' : 'rascunho', tags: ['reescrito', ...(c.tags ?? [])], suspended: false,
    }
    const old = existing.get(id)
    if (!old) { existing.set(id, row); added++ }
    else if (untouched(old)) { if (strip(old) !== strip(row) || old.deletedAt) { existing.set(id, { ...row, createdAt: old.createdAt }); updated++ } }
    else {
      // cartão do usuário: nunca muda o texto; só acrescenta dica, esquema e "por quê" que ainda não tenha
      const add: Partial<Row> = {}
      for (const k of ['mnemonic', 'visual', 'explanation'] as const) if (!old[k] && row[k]) add[k] = row[k]
      if (Object.keys(add).length) { existing.set(id, { ...old, ...add, updatedAt: now }); enriched++ }
      kept++
    }
  }
}
const archivedIds = new Set<string>()
for (const [id, r] of existing) {
  const sumId = String(r.summarySectionId ?? '').split('#')[0]
  const isOld = id.startsWith('g-')
  if (r.deletedAt) continue
  if (flag === '--arquivar-antigos' && isOld) { existing.set(id, { ...r, deletedAt: now, updatedAt: now }); archivedIds.add(id); oldArchived++ }
  else if (id.startsWith('b-') && inRun.has(sumId) && !seen.has(id) && untouched(r)) { existing.set(id, { ...r, deletedAt: now, updatedAt: now, importedAt: now }); archivedIds.add(id); archived++ }
}
writeTable(dataDir, 'cards', [...existing.values()])
if (archivedIds.size) {
  // estados e respostas dos cartões arquivados (testes) também saem das contas
  for (const table of ['cardStates', 'reviewLogs'] as const) {
    const rows = readTable(dataDir, table)
    let n = 0
    const out = rows.map((r) => (archivedIds.has(String(r.cardId)) && !r.deletedAt ? (n++, { ...r, deletedAt: now, updatedAt: now }) : r))
    if (n) { writeTable(dataDir, table, out); console.log(`${table}: ${n} arquivados`) }
  }
}
console.log(`cartões reescritos: ${added} novos, ${updated} atualizados, ${kept} preservados (${enriched} com dica/esquema acrescentados), ${archived} arquivados; antigos arquivados: ${oldArchived}.`)
