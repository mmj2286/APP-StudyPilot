/**
 * Grava conteúdo estruturado (RIPEAM visual, desenhos, mapa) no repositório PRIVADO de dados. Nunca no repositório público.
 * Uso: npx tsx tools/publish-contents.ts <tipo> <itemCode> <conteudo.json> <pasta do clone do repositório de dados>
 * Entrada: [{ key, title, data, locator, tags? }] — id estável: ct-<tipo>-<key>. Valida o `data` com o esquema do tipo.
 * Registro editado no app depois da importação (updatedAt > importedAt) é mantido.
 */
import { readFileSync } from 'node:fs'
import { Content } from '../src/schemas/entities'
import { RipeamData } from '../src/domain/ripeam'
import { readTable, writeTable, type Row } from './dataRepo'

type In = { key: string; title: string; data: Record<string, unknown>; locator: string; tags?: string[] }
const [kind, itemCode, inPath, dataDir] = process.argv.slice(2)
if (!kind || !itemCode || !inPath || !dataDir) { console.error('Uso: npx tsx tools/publish-contents.ts <tipo> <itemCode> <conteudo.json> <pasta do repositório de dados>'); process.exit(1) }
const DATA_SCHEMAS: Record<string, { safeParse: (x: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } } }> = { ripeam: RipeamData }
const input = JSON.parse(readFileSync(inPath, 'utf8')) as In[]
const now = new Date().toISOString()
const rows = new Map(readTable(dataDir, 'contents').map((r) => [r.id, r]))
const errors: string[] = []
let added = 0, updated = 0, kept = 0
const seen = new Set<string>()
for (const c of input) {
  const id = `ct-${kind}-${c.key}`
  if (seen.has(id)) { errors.push(`chave repetida: ${c.key}`); continue }
  seen.add(id)
  const ds = DATA_SCHEMAS[kind]?.safeParse(c.data)
  if (ds && !ds.success) { errors.push(`${c.key}: ${ds.error!.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`); continue }
  const old = rows.get(id)
  if (old && old.importedAt && String(old.updatedAt) > String(old.importedAt)) { kept++; continue }
  const row = { id, kind, itemCode, title: c.title, data: c.data, source: { itemCode, locator: c.locator }, validation: 'validado', tags: c.tags ?? [], createdAt: (old?.createdAt as string) ?? now, updatedAt: now, importedAt: now }
  const p = Content.safeParse(row)
  if (!p.success) { errors.push(`${c.key}: ${p.error.issues[0]?.message}`); continue }
  rows.set(id, { ...p.data, importedAt: now } as Row)
  if (old) updated++; else added++
}
if (errors.length) { console.error(`Conteúdo inválido (nada gravado):\n${errors.join('\n')}`); process.exit(1) }
writeTable(dataDir, 'contents', [...rows.values()])
console.log(`${added} novos, ${updated} atualizados, ${kept} mantidos (editados no app).`)
