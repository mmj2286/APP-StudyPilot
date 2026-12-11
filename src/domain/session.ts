/** Montagem da fila de revisão (TD-20): função pura para testar. */
export type QCard = { id: string; itemCode: string; validation: string; suspended?: boolean; deletedAt?: string; createdAt: string }
export type QState = { cardId: string; due: string; state: string }

export function disciplineOf(itemCode: string) {
  return itemCode.split('-')[0] ?? ''
}

/** Intercala por matéria mantendo a ordem relativa dentro de cada uma. */
export function interleave<T>(list: T[], key: (x: T) => string): T[] {
  const groups = new Map<string, T[]>()
  for (const x of list) groups.set(key(x), [...(groups.get(key(x)) ?? []), x])
  const out: T[] = []
  const queues = [...groups.values()]
  while (queues.some((q) => q.length)) for (const q of queues) if (q.length) out.push(q.shift()!)
  return out
}

export function buildQueue(opts: {
  cards: QCard[]
  states: Map<string, QState>
  now: Date
  newLimit: number
  newDoneToday: number
  planOrder: Map<string, number>
  onlyDue?: boolean
  itemCode?: string
}): { due: string[]; fresh: string[] } {
  const nowIso = opts.now.toISOString()
  const usable = opts.cards.filter((c) => c.validation === 'validado' && !c.suspended && !c.deletedAt && (!opts.itemCode || c.itemCode === opts.itemCode))
  const dueCards = usable
    .filter((c) => {
      const s = opts.states.get(c.id)
      return s && s.state !== 'new' && s.due <= nowIso
    })
    .sort((a, b) => opts.states.get(a.id)!.due.localeCompare(opts.states.get(b.id)!.due))
  const due = interleave(dueCards, (c) => disciplineOf(c.itemCode)).map((c) => c.id)
  if (opts.onlyDue) return { due, fresh: [] }
  const left = Math.max(0, opts.newLimit - opts.newDoneToday)
  const order = (c: QCard) => opts.planOrder.get(c.itemCode) ?? 1e9
  const fresh = usable
    .filter((c) => !opts.states.get(c.id) || opts.states.get(c.id)!.state === 'new')
    .sort((a, b) => order(a) - order(b) || a.createdAt.localeCompare(b.createdAt))
    .slice(0, left)
    .map((c) => c.id)
  return { due, fresh }
}

/** Depois de responder: se o cartão vence de novo em pouco tempo, volta na mesma sessão. */
export function requeue(queue: string[], cardId: string, nextDue: Date, now: Date, withinMin = 20): string[] {
  const rest = queue.filter((id) => id !== cardId)
  if (nextDue.getTime() - now.getTime() > withinMin * 60_000) return rest
  const pos = Math.min(3, rest.length)
  return [...rest.slice(0, pos), cardId, ...rest.slice(pos)]
}

/** "Texto com {{resposta}}" → frente com lacuna e resposta(s). */
export function parseCloze(text: string): { front: string; answers: string[] } {
  const answers: string[] = []
  const front = text.replace(/\{\{(.+?)\}\}/g, (_m, a: string) => {
    answers.push(a.trim())
    return '[…]'
  })
  return { front, answers }
}
