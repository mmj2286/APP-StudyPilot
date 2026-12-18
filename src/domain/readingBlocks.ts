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
