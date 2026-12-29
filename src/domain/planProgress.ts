/**
 * Andamento do plano (RF-22, TD-44): progresso de cada item pelo que o usuário FEZ (ler o resumo e responder os
 * cartões) e comparação com o que o plano previa até hoje. Função pura.
 */
import type { Schedule } from './planSchedule'

export type Evidence = { sections: number; read: number; cards: number; seen: number }
export type Stage = 'nao_iniciado' | 'lendo' | 'cartoes' | 'concluido'
export const STAGE_LABEL: Record<Stage, string> = { nao_iniciado: 'não iniciado', lendo: 'lendo o resumo', cartoes: 'fazendo os cartões', concluido: 'concluído' }
/** Item concluído = resumo todo lido e pelo menos 90% dos cartões respondidos uma vez. */
export const CARDS_DONE = 0.9

export type ItemProg = Evidence & { readFrac: number; cardFrac: number; pct: number; stage: Stage }

export function itemProgress(e: Evidence, manualStatus?: string): ItemProg {
  const readFrac = e.sections ? e.read / e.sections : 0
  const cardFrac = e.cards ? e.seen / e.cards : 0
  const hasSum = e.sections > 0, hasCards = e.cards > 0
  // metade leitura, metade cartões (o que existir)
  const parts = [hasSum ? readFrac : null, hasCards ? Math.min(1, cardFrac / CARDS_DONE) : null].filter((x): x is number => x !== null)
  let pct = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0
  const done = (hasSum || hasCards) && (!hasSum || readFrac >= 1) && (!hasCards || cardFrac >= CARDS_DONE)
  let stage: Stage = done ? 'concluido' : e.read === 0 && e.seen === 0 ? 'nao_iniciado' : hasSum && readFrac < 1 ? 'lendo' : 'cartoes'
  if (manualStatus === 'concluido') { stage = 'concluido'; pct = 1 }
  else if (manualStatus === 'em_andamento' && stage === 'nao_iniciado') stage = 'lendo'
  return { ...e, readFrac, cardFrac, pct: done ? 1 : pct, stage }
}

export type Pace = {
  started: boolean
  expectedMin: number
  doneMin: number
  /** positivo = adiantado */
  deltaMin: number
  deltaDays: number
  kind: 'adiantado' | 'em_dia' | 'atrasado'
  doneItems: number
  totalItems: number
}

/** Esperado = conteúdo que o plano distribuía antes de hoje; feito = minutos de cada item × progresso dele. */
export function planPace(schedule: Schedule, prog: Map<string, ItemProg>, today: string, planStart: string): Pace {
  const expectedMin = schedule.entries.reduce((a, e) => a + e.segments.filter((s) => s.date < today).reduce((b, s) => b + s.minutes, 0), 0)
  const doneMin = schedule.entries.reduce((a, e) => a + e.minutes * (prog.get(e.item.id)?.pct ?? (e.item.status === 'concluido' ? 1 : 0)), 0)
  const deltaMin = doneMin - expectedMin
  const perDay = Math.max(1, schedule.weeklyMin / 7)
  const deltaDays = Math.round(deltaMin / perDay)
  const kind = deltaDays >= 1 ? 'adiantado' : deltaDays <= -1 ? 'atrasado' : 'em_dia'
  const doneItems = schedule.entries.filter((e) => (prog.get(e.item.id)?.stage ?? (e.item.status === 'concluido' ? 'concluido' : '')) === 'concluido').length
  return { started: today >= planStart, expectedMin, doneMin: Math.round(doneMin), deltaMin: Math.round(deltaMin), deltaDays, kind, doneItems, totalItems: schedule.entries.length }
}

/** Mudança de status sugerida pelo que foi feito (nunca rebaixa): leitura começou → em andamento; critério cumprido → concluído. */
export function autoStatus(current: string, p: ItemProg): 'em_andamento' | 'concluido' | null {
  if (p.stage === 'concluido' && current !== 'concluido' && current !== 'revisao_necessaria') return 'concluido'
  if (p.stage !== 'nao_iniciado' && current === 'nao_iniciado') return 'em_andamento'
  return null
}
