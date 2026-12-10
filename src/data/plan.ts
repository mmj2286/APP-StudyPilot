import { db } from './db'
import { PlanItem, PlanVersion } from '../schemas/entities'
import { updateRow } from './library'
import type { z } from 'zod'

export type TPlanVersion = z.infer<typeof PlanVersion>
export type TPlanItem = z.infer<typeof PlanItem>

export const ACTIVE_ID = 'plan-ativo'
export const ORIGINAL_ID = 'plan-original'

export async function getPlan(id: string): Promise<TPlanVersion | undefined> {
  return (await db.planVersions.get(id)) as TPlanVersion | undefined
}
export async function listPlanItems(planVersionId: string): Promise<TPlanItem[]> {
  return ((await db.planItems.where('planVersionId').equals(planVersionId).toArray()) as TPlanItem[]).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}
export async function listPlanWeeks(planVersionId: string) {
  return (await db.planWeeks.where('planVersionId').equals(planVersionId).toArray()).sort((a, b) => (a.weekNumber as number) - (b.weekNumber as number))
}

const now = () => new Date().toISOString()

/** Atualiza o plano ativo e registra a mudança no histórico. */
export async function changePlan(patch: Partial<TPlanVersion>, historyText: string) {
  const plan = await getPlan(ACTIVE_ID)
  if (!plan) throw new Error('Plano não encontrado.')
  const history = [...(plan.history ?? []), { at: now(), text: historyText }].slice(-200)
  return updateRow<TPlanVersion>('planVersions', ACTIVE_ID, { ...patch, history }, PlanVersion as never)
}

export const savePlanItem = (id: string, patch: Partial<TPlanItem>) => updateRow<TPlanItem>('planItems', id, patch, PlanItem as never)

/** Grava várias novas posições numa transação e registra no histórico. */
export async function reorder(orders: Map<string, number>, historyText: string) {
  if (!orders.size) return
  await db.transaction('rw', db.planItems, db.planVersions, async () => {
    for (const [id, order] of orders) await savePlanItem(id, { order })
    await changePlan({}, historyText)
  })
}

export async function setItemStatus(item: TPlanItem, status: TPlanItem['status'], label: string) {
  await savePlanItem(item.id, { status, completedAt: status === 'concluido' ? now() : undefined })
  await changePlan({}, `${label}: ${statusLabel[status]}.`)
}

export const statusLabel: Record<TPlanItem['status'], string> = {
  nao_iniciado: 'Não iniciado', em_andamento: 'Em andamento', concluido: 'Concluído', revisao_necessaria: 'Precisa revisar', reprogramado: 'Reprogramado',
}
