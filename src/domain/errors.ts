import { todayISO } from '../lib/dates'

/** Caderno de erros (RF-09, TD-27): derivado do histórico de respostas — nada é gravado em duplicidade. */
export type ErrLog = { cardId: string; reviewedAt: string; rating: number; typedAnswer?: string; deletedAt?: string; confidence?: number }
export type ErrorEntry = {
  cardId: string
  /** quantas vezes respondeu "Errei" */
  count: number
  firstAt: string
  lastErrAt: string
  /** última resposta digitada num erro, se houver */
  given?: string
  /** dias distintos com acerto (Bom/Fácil) depois do último erro */
  okDaysAfter: number
  status: 'aberto' | 'resolvido'
  /** errou 2 vezes ou mais e ainda está aberto */
  recurrent: boolean
  /** o último erro foi com confiança alta (Razoavelmente seguro/Certeza) — "ilusão de domínio" (RF-14) */
  sure: boolean
}

/** Regra: o erro se resolve com acertos (Bom ou Fácil) em RESOLVE_DAYS dias diferentes depois do último "Errei". */
export const RESOLVE_DAYS = 2
export const RECURRENT_MIN = 2

const day = (iso: string) => todayISO(new Date(iso))

export function buildErrorBook(logs: ErrLog[]): ErrorEntry[] {
  const byCard = new Map<string, ErrLog[]>()
  for (const l of logs) {
    if (l.deletedAt) continue
    const a = byCard.get(l.cardId)
    if (a) a.push(l)
    else byCard.set(l.cardId, [l])
  }
  const out: ErrorEntry[] = []
  for (const [cardId, list] of byCard) {
    const errs = list.filter((l) => l.rating === 1)
    if (!errs.length) continue
    errs.sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))
    const last = errs[errs.length - 1]!
    const okDaysAfter = new Set(list.filter((l) => l.rating >= 3 && l.reviewedAt > last.reviewedAt).map((l) => day(l.reviewedAt))).size
    const status = okDaysAfter >= RESOLVE_DAYS ? 'resolvido' : 'aberto'
    const given = [...errs].reverse().find((l) => l.typedAnswer?.trim())?.typedAnswer
    out.push({ cardId, count: errs.length, firstAt: errs[0]!.reviewedAt, lastErrAt: last.reviewedAt, given, okDaysAfter, status, recurrent: status === 'aberto' && errs.length >= RECURRENT_MIN, sure: (last.confidence ?? 0) >= 3 })
  }
  // ilusões de domínio abertas primeiro (RF-14), depois as mais recentes
  return out.sort((a, b) => Number(b.sure && b.status === 'aberto') - Number(a.sure && a.status === 'aberto') || b.lastErrAt.localeCompare(a.lastErrAt))
}

/** Erros abertos cujo último "Errei" foi a partir de `sinceDay` (AAAA-MM-DD, horário local). */
export function openSince(book: ErrorEntry[], sinceDay: string): ErrorEntry[] {
  return book.filter((e) => e.status === 'aberto' && day(e.lastErrAt) >= sinceDay)
}
