/**
 * Domínio em 3 dimensões (RF-15, TD-37): função pura.
 * "O que eu realmente aprendi e ainda consigo lembrar?" — ler o resumo não conta; só respostas contam.
 *  - memorizar: cartões do item (nível do domínio por item, TD-29, com retenção FSRS)
 *  - resolver: questões do banco/simulados do item
 *  - relacionar: cartões de caso/contraste e questões de caso (aplicar e comparar conceitos)
 * Acerto chutado (confiança 1) não conta (RF-14). Evidência antiga perde valor: refaça para provar que ainda lembra.
 */
import type { ItemMastery, MLog } from './mastery'
import { masteryHit } from './mastery'

export type Dim = 'memorizar' | 'resolver' | 'relacionar'
export const DIMS: Dim[] = ['memorizar', 'resolver', 'relacionar']
export const DIM_LABEL: Record<Dim, string> = { memorizar: 'Memorizar', resolver: 'Resolver', relacionar: 'Relacionar' }
export const DIM_HINT: Record<Dim, string> = {
  memorizar: 'lembrar fatos, números e definições (cartões)',
  resolver: 'acertar questões no estilo da prova',
  relacionar: 'aplicar a um caso e comparar conceitos parecidos',
}
export type DimStatus = 'sem_material' | 'nao_testado' | 'fraco' | 'parcial' | 'ok'
export const STATUS_LABEL: Record<DimStatus, string> = { sem_material: 'sem material', nao_testado: 'não testado', fraco: 'fraco', parcial: 'parcial', ok: 'ok' }

export type DimResult = { dim: Dim; status: DimStatus; attempts: number; acc: number | null; days: number; lastAt?: string; why: string; next?: string }

export type DimCriteria = { window: number; minAttempts: number; okAcc: number; weakAcc: number; minDays: number; staleDays: number }
export const RESOLVER: DimCriteria = { window: 10, minAttempts: 5, okAcc: 0.8, weakAcc: 0.6, minDays: 2, staleDays: 45 }
export const RELACIONAR: DimCriteria = { window: 10, minAttempts: 3, okAcc: 0.8, weakAcc: 0.6, minDays: 2, staleDays: 45 }

const pct = (x: number) => `${Math.round(x * 100)}%`
const daysBetween = (a: string, b: Date) => Math.floor((b.getTime() - Date.parse(a)) / 86400_000)

/** Avalia uma dimensão a partir das respostas (cardId = id do cartão ou q:<id>) a um conjunto de materiais. */
export function evalDim(dim: Dim, materialIds: Set<string>, logs: MLog[], now: Date, c: DimCriteria): DimResult {
  if (!materialIds.size) return { dim, status: 'sem_material', attempts: 0, acc: null, days: 0, why: 'O item ainda não tem material para esta dimensão.' }
  const mine = logs.filter((l) => materialIds.has(l.cardId)).sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))
  if (!mine.length) return { dim, status: 'nao_testado', attempts: 0, acc: null, days: 0, why: `${materialIds.size} disponíveis, nenhum respondido.`, next: 'Responda para medir.' }
  const recent = mine.slice(-c.window)
  const attempts = recent.length
  const acc = recent.filter(masteryHit).length / attempts
  const days = new Set(recent.map((l) => l.dayKey)).size
  const lastAt = recent[attempts - 1]!.reviewedAt
  const age = daysBetween(lastAt, now)
  const stats = `${pct(acc)} em ${attempts} resposta${attempts === 1 ? '' : 's'}, ${days} dia${days === 1 ? '' : 's'}`
  const base = { dim, attempts, acc, days, lastAt }
  if (acc < c.weakAcc) return { ...base, status: 'fraco', why: `${stats}.`, next: `Chegar a ${pct(c.weakAcc)} para sair de "fraco".` }
  const miss: string[] = []
  if (acc < c.okAcc) miss.push(`acerto de ${pct(c.okAcc)}`)
  if (attempts < c.minAttempts) miss.push(`mais ${c.minAttempts - attempts} resposta(s)`)
  if (days < c.minDays) miss.push(`respostas em ${c.minDays} dias diferentes`)
  if (age > c.staleDays) miss.push(`refazer: a última resposta foi há ${age} dias`)
  if (miss.length) return { ...base, status: 'parcial', why: `${stats}.`, next: `Para "ok": ${miss.join('; ')}.` }
  return { ...base, status: 'ok', why: `${stats}, última há ${age} dia${age === 1 ? '' : 's'}.` }
}

/** Memorizar reaproveita o nível do domínio por item (cartões, retenção FSRS, erros recorrentes). */
export function memorizarDim(m: ItemMastery): DimResult {
  const base = { dim: 'memorizar' as const, attempts: m.attempts, acc: m.acc, days: m.days }
  if (!m.cards) return { ...base, status: 'sem_material', why: 'O item ainda não tem cartões aprovados.' }
  if (!m.attempts) return { ...base, status: 'nao_testado', why: `${m.cards} cartões, nenhum respondido.`, next: 'Responda cartões do item.' }
  if (m.level === 'dominado') return { ...base, status: 'ok', why: m.why }
  if (m.level === 'consolidacao') return { ...base, status: 'parcial', why: m.why, next: m.next[0] }
  return { ...base, status: (m.acc ?? 0) < 0.6 ? 'fraco' : 'parcial', why: m.why, next: m.next[0] }
}

export type ItemDims = { itemCode: string; dims: Record<Dim, DimResult>; learned: boolean; gaps: Dim[] }

/** Aprendido de verdade = toda dimensão com material está "ok". Sem nenhuma resposta, nunca. */
export function combineDims(itemCode: string, dims: Record<Dim, DimResult>): ItemDims {
  const withMat = DIMS.filter((d) => dims[d].status !== 'sem_material')
  const gaps = withMat.filter((d) => dims[d].status !== 'ok')
  return { itemCode, dims, learned: withMat.length > 0 && gaps.length === 0, gaps }
}

/**
 * Ajusta o nível do domínio por item: "Dominado" exige também resolver e relacionar "ok" (quando há material).
 * Sem isso, fica "Em consolidação" e o que falta é listado.
 */
export function applyDims(m: ItemMastery, d: ItemDims): ItemMastery {
  if (m.level !== 'dominado') {
    const extra = d.gaps.filter((g) => g !== 'memorizar' && d.dims[g].next).map((g) => `${DIM_LABEL[g]}: ${d.dims[g].next}`)
    return extra.length ? { ...m, next: [...m.next, ...extra] } : m
  }
  const block = d.gaps.filter((g) => g !== 'memorizar')
  if (!block.length) return m
  return {
    ...m, level: 'consolidacao',
    why: `Cartões no nível de domínio, mas falta provar em ${block.map((g) => DIM_LABEL[g].toLowerCase()).join(' e ')}.`,
    next: block.map((g) => `${DIM_LABEL[g]} (${STATUS_LABEL[d.dims[g].status]}): ${d.dims[g].next ?? 'responda mais.'}`),
  }
}

/** Material relacional: cartões de caso ou marcados como contraste/caso/relação; questões de caso. */
export const isRelationalCard = (c: { type: string; tags?: string[] }) => c.type === 'caso' || (c.tags ?? []).some((t) => t === 'contraste' || t === 'caso' || t === 'relacao')
export const isRelationalQuestion = (q: { kind: string }) => q.kind === 'caso'

/** Ordem de treino: nunca respondidos, depois último erro (ou chute), depois os respondidos há mais tempo. */
export function pickForTraining(ids: string[], logs: { cardId: string; reviewedAt: string; rating: number; confidence?: number }[], n: number): string[] {
  const last = new Map<string, { at: string; ok: boolean }>()
  for (const l of logs) {
    const p = last.get(l.cardId)
    if (!p || l.reviewedAt > p.at) last.set(l.cardId, { at: l.reviewedAt, ok: l.rating > 1 && l.confidence !== 1 })
  }
  const rank = (id: string) => { const x = last.get(id); return !x ? 0 : !x.ok ? 1 : 2 }
  return [...ids].sort((a, b) => rank(a) - rank(b) || (last.get(a)?.at ?? '').localeCompare(last.get(b)?.at ?? '') || a.localeCompare(b)).slice(0, n)
}
