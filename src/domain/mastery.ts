/**
 * Domínio por item (RF-11, TD-29): função pura, recalculada sempre (o nível pode cair).
 * Acerto = qualquer nota exceto "Errei" (rating 1), salvo se chutado (confiança 1). Usa as últimas WINDOW respostas do item.
 */

export type MasteryLevel = 'nao_iniciado' | 'estudado' | 'revisado' | 'consolidacao' | 'dominado'
export const LEVEL_LABEL: Record<MasteryLevel, string> = {
  nao_iniciado: 'Não iniciado', estudado: 'Estudado', revisado: 'Revisado', consolidacao: 'Em consolidação', dominado: 'Dominado',
}
export const LEVEL_ORDER: MasteryLevel[] = ['nao_iniciado', 'estudado', 'revisado', 'consolidacao', 'dominado']

export type MasteryCriteria = {
  consolidAcc: number; consolidDays: number
  masterAcc: number; masterAttempts: number; masterDays: number; masterSpanDays: number; masterRetention: number
}
export const DEFAULT_CRITERIA: MasteryCriteria = {
  consolidAcc: 0.7, consolidDays: 2, masterAcc: 0.85, masterAttempts: 10, masterDays: 3, masterSpanDays: 7, masterRetention: 0.85,
}
export const WINDOW = 20

export type MLog = { cardId: string; reviewedAt: string; rating: number; dayKey: string; confidence?: number }
/** Acerto no domínio: nota diferente de "Errei" e não chutado (RF-14). */
export const masteryHit = (l: MLog) => l.rating > 1 && l.confidence !== 1
export type ItemInput = {
  itemCode: string
  cardIds: string[]
  /** retenção estimada hoje por cartão já visto (FSRS) */
  retention: Map<string, number>
  logs: MLog[]
  studied: boolean
  openRecurrent: number
}
export type ItemMastery = {
  itemCode: string; level: MasteryLevel; why: string; next: string[]
  attempts: number; acc: number | null; days: number; spanDays: number; retention: number | null; seen: number; cards: number; openRecurrent: number
}

const pct = (x: number) => `${Math.round(x * 100)}%`
const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`

function dayDiff(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400_000)
}

export function itemMastery(inp: ItemInput, c: MasteryCriteria = DEFAULT_CRITERIA): ItemMastery {
  const ids = new Set(inp.cardIds)
  const logs = inp.logs.filter((l) => ids.has(l.cardId)).sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))
  const recent = logs.slice(-WINDOW)
  const attempts = recent.length
  const acc = attempts ? recent.filter(masteryHit).length / attempts : null
  const dayKeys = [...new Set(recent.map((l) => l.dayKey))].sort()
  const days = dayKeys.length
  const spanDays = days ? dayDiff(dayKeys[0]!, dayKeys[days - 1]!) : 0
  const rets = inp.cardIds.map((id) => inp.retention.get(id)).filter((x): x is number => typeof x === 'number')
  const retention = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : null
  const base = { itemCode: inp.itemCode, attempts, acc, days, spanDays, retention, seen: rets.length, cards: inp.cardIds.length, openRecurrent: inp.openRecurrent }

  if (!attempts) {
    if (inp.studied) return { ...base, level: 'estudado', why: 'Você estudou o item, mas ainda não respondeu cartões dele.', next: [inp.cardIds.length ? 'Responda cartões do item para chegar a "Revisado".' : 'Este item ainda não tem cartões aprovados.'] }
    return { ...base, level: 'nao_iniciado', why: 'Nenhum estudo registrado e nenhum cartão respondido.', next: ['Estude o item (plano ou resumo) ou responda cartões dele.'] }
  }

  const a = acc!
  const consolidOk = a >= c.consolidAcc && days >= c.consolidDays
  const missMaster: string[] = []
  if (attempts < c.masterAttempts) missMaster.push(`mais ${plural(c.masterAttempts - attempts, 'resposta', 'respostas')} (tem ${attempts} de ${c.masterAttempts})`)
  if (a < c.masterAcc) missMaster.push(`acerto de ${pct(c.masterAcc)} (está em ${pct(a)})`)
  if (days < c.masterDays) missMaster.push(`respostas em ${c.masterDays} dias diferentes (tem ${days})`)
  if (spanDays < c.masterSpanDays) missMaster.push(`${c.masterSpanDays} dias entre a primeira e a última resposta (tem ${spanDays})`)
  if (retention === null || retention < c.masterRetention) missMaster.push(`retenção estimada de ${pct(c.masterRetention)} (está em ${retention === null ? '—' : pct(retention)})`)
  if (inp.openRecurrent > 0) missMaster.push(`resolver ${plural(inp.openRecurrent, 'erro recorrente aberto', 'erros recorrentes abertos')}`)

  const stats = `${pct(a)} de acerto em ${plural(attempts, 'resposta', 'respostas')}, ${plural(days, 'dia', 'dias')}`
  if (consolidOk && !missMaster.length) {
    return { ...base, level: 'dominado', why: `${stats}, ${spanDays} dias entre a primeira e a última, retenção estimada ${pct(retention!)} e nenhum erro recorrente aberto.`, next: ['Continue revisando quando os cartões vencerem para manter.'] }
  }
  if (consolidOk) return { ...base, level: 'consolidacao', why: `${stats} — passou de ${pct(c.consolidAcc)} em ${c.consolidDays}+ dias.`, next: missMaster.map((m) => `Para "Dominado": ${m}.`) }
  const miss: string[] = []
  if (a < c.consolidAcc) miss.push(`acerto de ${pct(c.consolidAcc)} (está em ${pct(a)})`)
  if (days < c.consolidDays) miss.push(`respostas em ${c.consolidDays} dias diferentes (tem ${days})`)
  return { ...base, level: 'revisado', why: `${stats}.`, next: miss.map((m) => `Para "Em consolidação": ${m}.`) }
}

export function levelCounts(list: ItemMastery[]): Record<MasteryLevel, number> {
  const out = Object.fromEntries(LEVEL_ORDER.map((l) => [l, 0])) as Record<MasteryLevel, number>
  for (const m of list) out[m.level]++
  return out
}
