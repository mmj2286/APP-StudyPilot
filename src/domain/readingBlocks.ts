/**
 * Blocos de teste da leitura (RF-20, TD-42): junta seções seguidas até ter cartões suficientes para um teste
 * que valha a pena, e acumula o que foi lido e não testado para um teste final. Função pura.
 */
export type BlockSize = 'curto' | 'medio' | 'longo'
export const BLOCK_TARGET: Record<BlockSize, number> = { curto: 12, medio: 24, longo: 40 }
export const BLOCK_LABEL: Record<BlockSize, string> = { curto: 'curto (~12 cartões)', medio: 'médio (~24)', longo: 'longo (~40)' }
/** Teste longo cansa: cada sessão de pendentes leva no máximo isto. */
export const MAX_SESSION = 50

export type SecInfo = { id: string; title: string; minutes: number; cards: number }
export type RBlock = { n: number; sectionIds: string[]; cards: number; minutes: number }

const isChapter = (t: string) => /^\s*(★\s*)?(cap[ií]tulo|cap\.|parte)\b/i.test(t)

export function groupSections(secs: SecInfo[], target: number): RBlock[] {
  const out: RBlock[] = []
  let cur: RBlock | null = null
  const close = () => { if (cur && cur.sectionIds.length) out.push(cur); cur = null }
  for (const s of secs) {
    // começo de capítulo fecha o bloco se ele já tem pelo menos metade do alvo
    if (cur && isChapter(s.title) && (cur as RBlock).cards >= target / 2) close()
    cur ??= { n: 0, sectionIds: [], cards: 0, minutes: 0 }
    cur.sectionIds.push(s.id)
    cur.cards += s.cards
    cur.minutes += s.minutes
    if (cur.cards >= target) close()
  }
  close()
  // último bloco pequeno demais junta-se ao anterior
  if (out.length > 1 && out[out.length - 1]!.cards < target / 2) {
    const last = out.pop()!
    const prev = out[out.length - 1]!
    prev.sectionIds.push(...last.sectionIds)
    prev.cards += last.cards
    prev.minutes += last.minutes
  }
  return out.map((b, i) => ({ ...b, n: i + 1 }))
}

/**
 * Pendentes: cartões de seções já marcadas como lidas que não foram respondidos depois da leitura
 * (nem no teste do bloco nem na revisão do dia). Mantém a ordem dos cartões recebida.
 */
export function pendingCards(cards: { id: string; sectionId: string }[], readAt: Map<string, string>, lastReview: Map<string, string>): string[] {
  return cards.filter((c) => {
    const r = readAt.get(c.sectionId)
    if (!r) return false
    const l = lastReview.get(c.id)
    return !l || l < r
  }).map((c) => c.id)
}

// ——— desempenho por bloco (RF-21, TD-43) ———
export type BLog = { cardId: string; reviewedAt: string; rating: number; confidence?: number; sessionId?: string }
export type BlockStatus = 'nao_testado' | 'fraco' | 'regular' | 'ok' | 'refazer'
export const BSTATUS_LABEL: Record<BlockStatus, string> = { nao_testado: 'não testado', fraco: 'fraco', regular: 'regular', ok: 'ok', refazer: 'refazer' }
export const BLOCK_OK = 0.8, BLOCK_WEAK = 0.6, BLOCK_STALE_DAYS = 30
export type BlockTry = { at: string; answered: number; correct: number; acc: number }
export type BlockPerf = { status: BlockStatus; last?: BlockTry; prev?: BlockTry; mean: number | null; tries: number; ageDays?: number }

/** Acerto: não é "Errei" e não foi chute (confiança 1), como no domínio. */
const hit = (l: BLog) => l.rating > 1 && l.confidence !== 1

/**
 * Cada sessão (sessionId) que respondeu uma parte razoável do bloco é uma tentativa; vale a 1ª resposta de cada cartão
 * na sessão (o cartão errado que volta na mesma sessão não conta de novo). O estado segue a ÚLTIMA tentativa;
 * a média de todas fica só como informação. Tentativa com mais de 30 dias = "refazer" (se não estiver fraca).
 */
export function blockPerf(cardIds: string[], logs: BLog[], now: Date): BlockPerf {
  const ids = new Set(cardIds)
  const min = Math.max(1, Math.min(5, Math.ceil(cardIds.length * 0.3)))
  const bySes = new Map<string, Map<string, BLog>>()
  for (const l of [...logs].sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))) {
    if (!ids.has(l.cardId) || !l.sessionId) continue
    const m = bySes.get(l.sessionId) ?? new Map<string, BLog>()
    if (!m.has(l.cardId)) m.set(l.cardId, l)
    bySes.set(l.sessionId, m)
  }
  const tries: BlockTry[] = [...bySes.values()].filter((m) => m.size >= min).map((m) => {
    const first = [...m.values()]
    const correct = first.filter(hit).length
    return { at: first.reduce((a, l) => (l.reviewedAt > a ? l.reviewedAt : a), ''), answered: first.length, correct, acc: correct / first.length }
  }).sort((a, b) => a.at.localeCompare(b.at))
  if (!tries.length) return { status: 'nao_testado', mean: null, tries: 0 }
  const last = tries[tries.length - 1]!
  const prev = tries.length > 1 ? tries[tries.length - 2] : undefined
  const ageDays = Math.floor((now.getTime() - Date.parse(last.at)) / 86400_000)
  const status: BlockStatus = last.acc < BLOCK_WEAK ? 'fraco' : ageDays > BLOCK_STALE_DAYS ? 'refazer' : last.acc >= BLOCK_OK ? 'ok' : 'regular'
  return { status, last, prev, mean: tries.reduce((a, t) => a + t.acc, 0) / tries.length, tries: tries.length, ageDays }
}

/** Soma de blocos (resumo, item ou matéria): contagem por estado e acerto da última tentativa ponderado pelos cartões. */
export type BlockSum = Record<BlockStatus, number> & { blocks: number; tested: number; acc: number | null }
export function sumBlocks(list: { perf: BlockPerf }[]): BlockSum {
  const s: BlockSum = { nao_testado: 0, fraco: 0, regular: 0, ok: 0, refazer: 0, blocks: list.length, tested: 0, acc: null }
  let c = 0, a = 0
  for (const { perf } of list) {
    s[perf.status]++
    if (perf.last) { s.tested++; c += perf.last.correct; a += perf.last.answered }
  }
  s.acc = a ? c / a : null
  return s
}
