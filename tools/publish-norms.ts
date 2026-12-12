/**
 * Grava as normas (tools/out/norms.json, gerado por tools/import_norms.py) no repositório PRIVADO de dados.
 * Uso: npx tsx tools/publish-norms.ts tools/out/norms.json <pasta do clone do repositório de dados>
 *
 * Controle de alteração (RF-07, TD-28):
 * - norma nova: entra vigente;
 * - norma já publicada com o mesmo texto: nada muda;
 * - texto diferente: NÃO substitui o vigente — cada dispositivo alterado/novo/removido ganha pendingChange/pendingText
 *   e a norma fica "pendente" até o usuário tocar em "Validar nova versão" no app.
 */
import { readFileSync } from 'node:fs'
import { readTable, writeTable, type Row } from './dataRepo'

type InNorm = { id: string; itemCode: string; title: string; kind: string; versionLabel: string; sourceFile: string; textHash: string }
type InProv = { id: string; normId: string; parentId: string | null; type: string; label: string; heading?: string; text: string; note: string; order: number; revoked?: boolean }

const [inPath, dataDir] = process.argv.slice(2)
if (!inPath || !dataDir) {
  console.error('Uso: npx tsx tools/publish-norms.ts <norms.json> <pasta do repositório de dados>')
  process.exit(1)
}
const input = JSON.parse(readFileSync(inPath, 'utf8')) as { norms: InNorm[]; provisions: InProv[] }
const now = new Date().toISOString()
const HEAD = new Set(['livro', 'titulo', 'capitulo', 'secao', 'subsecao', 'anexo'])

const norms = new Map(readTable(dataDir, 'norms').map((r) => [r.id, r]))
const provs = new Map(readTable(dataDir, 'provisions').map((r) => [r.id, r]))
const report: string[] = []

const clean = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== undefined && v !== null && (v !== '' || k === 'text')))
const structural = (p: InProv) => clean({ normId: p.normId, parentId: p.parentId ?? undefined, type: p.type, label: p.label, heading: p.heading, order: p.order })

for (const n of input.norms) {
  const incoming = input.provisions.filter((p) => p.normId === n.id)
  const old = norms.get(n.id)
  if (!old || old.deletedAt) {
    norms.set(n.id, clean({ ...n, status: 'vigente', createdAt: now, updatedAt: now, importedAt: now, validatedAt: now }) as Row)
    for (const p of incoming) provs.set(p.id, clean({ id: p.id, ...structural(p), text: p.text, note: p.note, revoked: p.revoked, createdAt: now, updatedAt: now, importedAt: now }) as Row)
    report.push(`${n.id}: nova, ${incoming.length} dispositivos.`)
    continue
  }
  if (old.textHash === n.textHash && old.status === 'vigente') {
    report.push(`${n.id}: sem alteração.`)
    continue
  }
  let changed = 0, added = 0, removed = 0
  const seen = new Set<string>()
  for (const p of incoming) {
    seen.add(p.id)
    const cur = provs.get(p.id)
    if (!cur || cur.deletedAt) {
      if (HEAD.has(p.type)) provs.set(p.id, clean({ id: p.id, ...structural(p), text: p.text, createdAt: now, updatedAt: now, importedAt: now }) as Row)
      else { provs.set(p.id, clean({ id: p.id, ...structural(p), text: '', pendingChange: 'novo', pendingText: p.text, pendingNote: p.note, createdAt: now, updatedAt: now, importedAt: now }) as Row); added++ }
      continue
    }
    const base = { ...cur, ...structural(p) } as Row
    delete base.pendingChange; delete base.pendingText; delete base.pendingNote
    const same = (cur.text ?? '') === p.text && (cur.note ?? '') === (p.note ?? '')
    if (same || HEAD.has(p.type)) provs.set(p.id, { ...base, ...(HEAD.has(p.type) ? { text: p.text } : {}), updatedAt: now } as Row)
    else { provs.set(p.id, clean({ ...base, pendingChange: 'alterado', pendingText: p.text, pendingNote: p.note, updatedAt: now }) as Row); changed++ }
  }
  for (const [id, cur] of provs) {
    if (cur.normId !== n.id || seen.has(id) || cur.deletedAt) continue
    if (HEAD.has(String(cur.type))) provs.set(id, { ...cur, deletedAt: now, updatedAt: now })
    else { provs.set(id, { ...cur, pendingChange: 'removido', updatedAt: now }); removed++ }
  }
  const pending = changed + added + removed > 0
  norms.set(n.id, clean({ ...old, itemCode: n.itemCode, title: n.title, kind: n.kind, sourceFile: n.sourceFile,
    status: pending ? 'pendente' : 'vigente', pendingVersionLabel: pending ? n.versionLabel : undefined, pendingTextHash: pending ? n.textHash : undefined,
    textHash: pending ? old.textHash : n.textHash, updatedAt: now }) as Row)
  report.push(`${n.id}: ${pending ? `NOVA VERSÃO PENDENTE — ${changed} alterados, ${added} novos, ${removed} removidos (o app pede validação).` : 'só estrutura/rótulos atualizados.'}`)
}

writeTable(dataDir, 'norms', [...norms.values()])
writeTable(dataDir, 'provisions', [...provs.values()])
console.log(report.join('\n'))
