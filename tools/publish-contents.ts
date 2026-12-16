/**
 * Grava conteúdo estruturado (RIPEAM visual, desenhos, mapa) no repositório PRIVADO de dados. Nunca no repositório público.
 * Uso: npx tsx tools/publish-contents.ts <tipo> <itemCode> <conteudo.json> <pasta do clone do repositório de dados>
 * Entrada: [{ key, title, data, locator, tags? }] — id estável: ct-<tipo>-<key>. Valida o `data` com o esquema do tipo.
 * Registro editado no app depois da importação (updatedAt > importedAt) é mantido.
 */
import { readFileSync } from 'node:fs'
import { Content } from '../src/schemas/entities'
import { RipeamData } from '../src/domain/ripeam'
import { DiagramData, diagramCards } from '../src/domain/diagram'
import { ConceptData, relationCards } from '../src/domain/conceptmap'
import { createHash } from 'node:crypto'
import { readTable, writeTable, type Row } from './dataRepo'

type In = { key: string; title: string; data: Record<string, unknown>; locator: string; tags?: string[]; item?: string }
const [kind, itemCode, inPath, dataDir] = process.argv.slice(2)
if (!kind || !itemCode || !inPath || !dataDir) { console.error('Uso: npx tsx tools/publish-contents.ts <tipo> <itemCode> <conteudo.json> <pasta do repositório de dados>'); process.exit(1) }
const DATA_SCHEMAS: Record<string, { safeParse: (x: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } } }> = { ripeam: RipeamData, diagrama: DiagramData, conceito: ConceptData }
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
  const ic = c.item ?? (kind === 'conceito' ? ((c.data.items as string[])[0] ?? itemCode) : itemCode)
  const row = { id, kind, itemCode: ic, title: c.title, data: c.data, source: { itemCode: ic, locator: c.locator }, validation: 'validado', tags: c.tags ?? [], createdAt: (old?.createdAt as string) ?? now, updatedAt: now, importedAt: now }
  const p = Content.safeParse(row)
  if (!p.success) { errors.push(`${c.key}: ${p.error.issues[0]?.message}`); continue }
  rows.set(id, { ...p.data, importedAt: now } as Row)
  if (old) updated++; else added++
}
if (errors.length) { console.error(`Conteúdo inválido (nada gravado):\n${errors.join('\n')}`); process.exit(1) }
writeTable(dataDir, 'contents', [...rows.values()])
console.log(`${added} novos, ${updated} atualizados, ${kept} mantidos (editados no app).`)

// Desenhos: um cartão (FSRS) por parte; só acrescenta ou atualiza cartões desta ferramenta ainda intocados no app.
if (kind === 'diagrama') {
  const cards = new Map(readTable(dataDir, 'cards').map((r) => [r.id, r]))
  let ca = 0, cu = 0, ck = 0
  for (const c of input) {
    const id = `ct-${kind}-${c.key}`
    for (const g of diagramCards(id, c.title, DiagramData.parse(c.data))) {
      const cid = 'cd-' + createHash('sha1').update(g.key).digest('hex').slice(0, 14)
      const old = cards.get(cid)
      if (old && old.importedAt && String(old.updatedAt) > String(old.importedAt)) { ck++; continue }
      cards.set(cid, { id: cid, type: 'image_occlusion', front: g.front, back: g.back, explanation: g.explanation, mnemonic: g.mnemonic, mediaId: g.mediaId,
        itemCode, source: { itemCode, locator: c.locator }, origin: 'gerado', validation: 'validado', tags: ['desenho', 'conferida-claude'], suspended: (old?.suspended as boolean) ?? false,
        createdAt: (old?.createdAt as string) ?? now, updatedAt: now, importedAt: now } as Row)
      if (old) cu++; else ca++
    }
  }
  writeTable(dataDir, 'cards', [...cards.values()])
  console.log(`Cartões de desenho: ${ca} novos, ${cu} atualizados, ${ck} mantidos.`)
}

// Mapa: um cartão de relação por dependência (tag "relacao" → dimensão Relacionar).
if (kind === 'conceito') {
  const cards = new Map(readTable(dataDir, 'cards').map((r) => [r.id, r]))
  const list = input.map((c) => ({ id: `ct-${kind}-${c.key}`, key: c.key, title: c.title, d: ConceptData.parse(c.data) }))
  let ca = 0, cu = 0, ck = 0
  for (const g of relationCards(list)) {
    const cid = 'cr-' + createHash('sha1').update(g.key).digest('hex').slice(0, 14)
    const old = cards.get(cid)
    if (old && old.importedAt && String(old.updatedAt) > String(old.importedAt)) { ck++; continue }
    cards.set(cid, { id: cid, type: 'qa', front: g.front, back: g.back, itemCode: g.itemCode, source: { itemCode: g.itemCode, locator: 'Mapa de conhecimento' }, origin: 'gerado', validation: 'validado',
      tags: ['relacao', 'mapa', ...g.concepts.map((k) => `conceito:${k}`), 'conferida-claude'], suspended: (old?.suspended as boolean) ?? false, createdAt: (old?.createdAt as string) ?? now, updatedAt: now, importedAt: now } as Row)
    if (old) cu++; else ca++
  }
  writeTable(dataDir, 'cards', [...cards.values()])
  console.log(`Cartões de relação: ${ca} novos, ${cu} atualizados, ${ck} mantidos.`)
}
