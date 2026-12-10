import { db } from './db'
import { BibItem, Discipline, type TableName } from '../schemas/entities'
import type { z } from 'zod'

export type TBib = z.infer<typeof BibItem>
export type TDisc = z.infer<typeof Discipline>

const iso = () => new Date().toISOString()

export async function listDisciplines(): Promise<TDisc[]> {
  return ((await db.disciplines.toArray()) as TDisc[]).filter((d) => !d.deletedAt).sort((a, b) => a.order - b.order)
}

export async function listBibItems(): Promise<TBib[]> {
  return ((await db.bibItems.toArray()) as TBib[]).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

/** Toda gravação define updatedAt (TD-16) e valida com Zod. */
export async function updateRow<T extends { id: string }>(table: TableName, id: string, patch: Partial<T>, schema: z.ZodType<T>) {
  const old = await db.table_(table).get(id)
  if (!old) throw new Error('Registro não encontrado.')
  const next = schema.parse({ ...old, ...patch, id, updatedAt: iso() })
  await db.table_(table).put(next as never)
  return next
}

export const saveBibItem = (id: string, patch: Partial<TBib>) => updateRow<TBib>('bibItems', id, patch, BibItem as never)
export const archiveBibItem = (id: string, archived: boolean) => saveBibItem(id, { deletedAt: archived ? iso() : undefined })

/** Próximo número livre na matéria (ex.: II-14). */
export function nextItemCode(items: TBib[], disciplineCode: string): string {
  const nums = items.filter((i) => i.disciplineCode === disciplineCode).map((i) => Number(i.itemCode.split('-')[1]) || 0)
  return `${disciplineCode}-${Math.max(0, ...nums) + 1}`
}

export async function addBibItem(input: { disciplineCode: string; title: string; chaptersRequired?: string; priority?: string }): Promise<TBib> {
  const items = await listBibItems()
  const itemCode = nextItemCode(items, input.disciplineCode)
  const now = iso()
  const row = BibItem.parse({
    id: `bib-${itemCode}`, createdAt: now, updatedAt: now, itemCode, disciplineCode: input.disciplineCode, title: input.title.trim(),
    type: 'livro', chaptersRequired: input.chaptersRequired?.trim() || undefined, priority: input.priority || undefined,
    summaryFiles: [], editalVersion: '2026', status: 'nao_iniciado', order: Math.max(0, ...items.map((i) => i.order ?? 0)) + 10,
    notes: 'Incluído no app.',
  })
  await db.bibItems.put(row)
  return row
}

export type Coverage = { total: number; withSummary: number; toObtain: number; archived: number }
export function needsMaterial(b: TBib) {
  return /falta|atualizar|antiga|parcial/i.test(b.materialStatus ?? '') && /comprar|obter|contatar/i.test(b.howToGet ?? '')
}
export function coverage(items: TBib[]): Coverage {
  const live = items.filter((i) => !i.deletedAt)
  return { total: live.length, withSummary: live.filter((i) => i.summaryFiles.length > 0).length, toObtain: live.filter(needsMaterial).length, archived: items.length - live.length }
}
