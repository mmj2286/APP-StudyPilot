/**
 * Revisão inteligente (RF-10, TD-29): fila única em 5 faixas, cada uma intercalada por matéria.
 * vencidos → ilusões de domínio → erros recorrentes → acertos frágeis → baixo domínio → próximos do plano → conteúdo antigo (RF-14 acrescentou as faixas de confiança).
 */
import { disciplineOf, interleave, type QCard, type QState } from './session'
import type { MasteryLevel } from './mastery'

export type SmartReason = 'vencido' | 'ilusao' | 'recorrente' | 'fragil' | 'fraco' | 'plano' | 'novo' | 'antigo'
export const REASON_LABEL: Record<SmartReason, string> = {
  vencido: 'vencido', ilusao: 'errou com certeza', fragil: 'acerto sem segurança', recorrente: 'erro recorrente', fraco: 'item com baixo domínio', plano: 'próximo do plano', novo: 'novo (ordem do plano)', antigo: 'conteúdo antigo',
}
export type SmartEntry = { id: string; reason: SmartReason }

export const OLD_DAYS = 21
export const UPCOMING_ITEMS = 3
export const MAX_EXTRA = 120

export function buildSmartQueue(o: {
  cards: QCard[]
  states: Map<string, QState & { lastReview?: string }>
  now: Date
  /** retenção estimada hoje por cartão já visto */
  retention: Map<string, number>
  recurrentOpen: Set<string>
  /** RF-14: último erro com confiança alta, ainda não corrigido com segurança */
  illusion?: Set<string>
  /** RF-14: último acerto recente foi com Chutei/Dúvida */
  fragile?: Set<string>
  levels: Map<string, MasteryLevel>
  planOrder: Map<string, number>
  /** itens do plano ainda não concluídos, na ordem */
  upcoming: string[]
  newLimitLeft: number
}): SmartEntry[] {
  const nowIso = o.now.toISOString()
  const usable = o.cards.filter((c) => c.validation === 'validado' && !c.suspended && !c.deletedAt)
  const seen = (c: QCard) => { const s = o.states.get(c.id); return !!s && s.state !== 'new' }
  const R = (c: QCard) => o.retention.get(c.id) ?? 1
  const byR = (a: QCard, b: QCard) => R(a) - R(b)
  const used = new Set<string>()
  const out: SmartEntry[] = []
  const push = (list: QCard[], reason: SmartReason, cap = Infinity) => {
    const fresh = list.filter((c) => !used.has(c.id)).slice(0, cap)
    for (const c of interleave(fresh, (x) => disciplineOf(x.itemCode))) { used.add(c.id); out.push({ id: c.id, reason }) }
  }

  // 1. vencidos (mais atrasado primeiro)
  push(usable.filter((c) => seen(c) && o.states.get(c.id)!.due <= nowIso).sort((a, b) => o.states.get(a.id)!.due.localeCompare(o.states.get(b.id)!.due)), 'vencido')
  // 1b. ilusões de domínio (errou com certeza)
  if (o.illusion) push(usable.filter((c) => o.illusion!.has(c.id)).sort(byR), 'ilusao')
  // 2. erros recorrentes abertos
  push(usable.filter((c) => o.recurrentOpen.has(c.id)).sort(byR), 'recorrente')
  let extra = 0
  const cap = () => Math.max(0, MAX_EXTRA - extra)
  const before = () => out.length
  // 2b. acertos frágeis (acertou chutando ou em dúvida)
  let n0 = before()
  if (o.fragile) push(usable.filter((c) => o.fragile!.has(c.id)).sort(byR), 'fragil', cap())
  extra += out.length - n0
  // 3. baixo domínio: cartões já vistos de itens "Revisado"
  let n = before()
  push(usable.filter((c) => seen(c) && o.levels.get(c.itemCode) === 'revisado').sort(byR), 'fraco', cap())
  extra += out.length - n
  // 4. próximos do plano: novos na ordem do plano (limite diário) + vistos dos próximos itens
  n = before()
  const order = (c: QCard) => o.planOrder.get(c.itemCode) ?? 1e9
  push(usable.filter((c) => !seen(c)).sort((a, b) => order(a) - order(b) || a.createdAt.localeCompare(b.createdAt)).slice(0, Math.max(0, o.newLimitLeft)), 'novo')
  const next = new Set(o.upcoming.slice(0, UPCOMING_ITEMS))
  push(usable.filter((c) => seen(c) && next.has(c.itemCode)).sort(byR), 'plano', cap())
  extra += out.length - n
  // 5. conteúdo antigo: sem revisão há OLD_DAYS+ dias, menos lembrados primeiro
  const oldIso = new Date(o.now.getTime() - OLD_DAYS * 86400_000).toISOString()
  push(usable.filter((c) => seen(c) && (o.states.get(c.id)!.lastReview ?? '') < oldIso).sort(byR), 'antigo', cap())
  return out
}

export function reasonCounts(q: SmartEntry[]): Partial<Record<SmartReason, number>> {
  const m: Partial<Record<SmartReason, number>> = {}
  for (const e of q) m[e.reason] = (m[e.reason] ?? 0) + 1
  return m
}
