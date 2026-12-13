/**
 * Grava questões inéditas (rascunhos) no repositório PRIVADO de dados. Nunca no repositório público.
 * Uso: npx tsx tools/publish-questions.ts <questoes.json> <pasta do clone do repositório de dados> [--conferidas]
 * Entrada: [{ itemCode, kind, stem, statements?, options[5], answer (0–4), explanation, points?, locator, file? }]
 * - id estável: qb- + sha1(itemCode|stem)[:14]
 * - --conferidas (TD-31): questões já conferidas pelo Claude contra a fonte entram aprovadas ("validado") — o usuário pode rejeitar/editar no app;
 * - sem a opção, questão nova entra como rascunho; já existente só é atualizada se ainda for rascunho e não tiver sido editada no app.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Question } from '../src/schemas/entities'
import { readTable, writeTable, type Row } from './dataRepo'

type In = { itemCode: string; kind: string; stem: string; statements?: string[]; options: string[]; answer: number; explanation: string; points?: number; locator: string; file?: string; tags?: string[] }
const args = process.argv.slice(2)
const checked = args.includes('--conferidas')
const [inPath, dataDir] = args.filter((a) => !a.startsWith('--'))
if (!inPath || !dataDir) { console.error('Uso: npx tsx tools/publish-questions.ts <questoes.json> <pasta do repositório de dados>'); process.exit(1) }
const input = JSON.parse(readFileSync(inPath, 'utf8')) as In[]
const now = new Date().toISOString()
const rows = new Map(readTable(dataDir, 'questions').map((r) => [r.id, r]))
let added = 0, updated = 0, kept = 0
const errors: string[] = []
for (const q of input) {
  const id = 'qb-' + createHash('sha1').update(`${q.itemCode}|${q.stem}`).digest('hex').slice(0, 14)
  const old = rows.get(id)
  const row = { id, itemCode: q.itemCode, kind: q.kind, stem: q.stem, statements: q.statements?.length ? q.statements : undefined, options: q.options, answer: q.answer,
    explanation: q.explanation, points: q.points ?? 1, source: { itemCode: q.itemCode, locator: q.locator, ...(q.file ? { file: q.file } : {}) }, origin: 'gerado', validation: checked ? 'validado' : 'rascunho',
    tags: q.tags ?? [], createdAt: (old?.createdAt as string) ?? now, updatedAt: now, importedAt: now }
  const parsed = Question.safeParse(row)
  if (!parsed.success) { errors.push(`${q.itemCode} "${q.stem.slice(0, 50)}…": ${parsed.error.issues[0]?.message}`); continue }
  // atualizável: rascunho, ou (com --conferidas) questão aprovada pelo próprio Claude; nunca se o usuário editou, aprovou por conta própria ou rejeitou
  // mesmo enunciado com afirmativas diferentes = outra questão (colisão de id): não sobrescrever
  const sameSt = JSON.stringify(old?.statements ?? []) === JSON.stringify(q.statements ?? [])
  if (old && !sameSt && !process.argv.includes('--afirmativas-editadas')) { errors.push(`${q.itemCode} "${q.stem.slice(0, 50)}…": enunciado igual a outra questão com afirmativas diferentes — mude o enunciado`); continue }
  const mine = checked && old?.validation === 'validado' && Array.isArray(old?.tags) && (old!.tags as string[]).includes('conferida-claude')
  if (old && ((old.validation !== 'rascunho' && !mine) || (old.importedAt && String(old.updatedAt) > String(old.importedAt)))) { kept++; continue }
  rows.set(id, { ...parsed.data, importedAt: now } as Row)
  if (old) updated++
  else added++
}
if (errors.length) { console.error(`Questões inválidas (nada gravado):\n${errors.join('\n')}`); process.exit(1) }
writeTable(dataDir, 'questions', [...rows.values()])
console.log(`${added} novas, ${updated} atualizadas, ${kept} mantidas (já aprovadas/rejeitadas/editadas no app).`)
