import { addDays, mondayOf, weekday } from '../lib/dates'
import type { Schedule } from './planSchedule'

/** Blocos do dia (learning-methods §5). */
export type BlockKey = 'revisao' | 'conteudo' | 'pratica' | 'fechamento' | 'extra'
export const BLOCK_INFO: Record<BlockKey, { name: string; why: string }> = {
  revisao: { name: 'Revisão', why: 'Cartões vencidos: recuperar o que está para ser esquecido fixa a memória.' },
  conteudo: { name: 'Conteúdo novo', why: 'Item do dia no resumo, em partes; ao fim de cada parte, teste-se e marque como lida.' },
  pratica: { name: 'Prática', why: 'Cartões do item do dia e de itens anteriores, intercalados; valide os rascunhos do item.' },
  fechamento: { name: 'Fechamento', why: 'Refazer o que errou hoje — ou inglês/SMCP duas vezes por semana.' },
  extra: { name: 'Hora extra', why: 'Adiantar cartões novos do próximo item ou revisar o que está fraco.' },
}
const BASE: [BlockKey, number][] = [['revisao', 20], ['conteudo', 90], ['pratica', 40], ['fechamento', 30]]
const PRESETS: Record<number, [BlockKey, number][]> = {
  30: [['revisao', 10], ['conteudo', 20]],
  60: [['revisao', 15], ['conteudo', 35], ['fechamento', 10]],
  120: [['revisao', 15], ['conteudo', 65], ['pratica', 25], ['fechamento', 15]],
  180: BASE,
}

/** Divide o tempo do dia nos blocos (presets para 30 min/1 h/2 h/3 h; proporcional nos demais, em múltiplos de 5). */
export function splitDay(totalMin: number): { key: BlockKey; min: number }[] {
  const preset = PRESETS[totalMin]
  if (preset) return preset.map(([key, min]) => ({ key, min }))
  const k = totalMin / 180
  const out = BASE.map(([key, min]) => ({ key, min: Math.max(5, Math.round((min * k) / 5) * 5) }))
  const diff = totalMin - out.reduce((a, b) => a + b.min, 0)
  out[1]!.min += diff // o conteúdo absorve o arredondamento
  return out
}

export type SessionLike = { start: string; end: string; durationMin: number; deletedAt?: string }

/** Data local (AAAA-MM-DD) de um ISO. */
export const localDate = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function minutesByDay(sessions: SessionLike[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const s of sessions) if (!s.deletedAt) m.set(localDate(s.start), (m.get(localDate(s.start)) ?? 0) + s.durationMin)
  return m
}

export type Totals = { today: number; week: number; month: number; streak: number; byDay: Map<string, number> }

/** Minutos de hoje/semana (seg–dom)/mês e sequência de dias seguidos com estudo (hoje ou ontem como último). */
export function totals(sessions: SessionLike[], today: string): Totals {
  const byDay = minutesByDay(sessions)
  const mon = mondayOf(today)
  let week = 0
  for (let i = 0; i < 7; i++) week += byDay.get(addDays(mon, i)) ?? 0
  let month = 0
  for (const [d, m] of byDay) if (d.slice(0, 7) === today.slice(0, 7)) month += m
  let streak = 0
  let d = (byDay.get(today) ?? 0) > 0 ? today : addDays(today, -1)
  while ((byDay.get(d) ?? 0) > 0) {
    streak++
    d = addDays(d, -1)
  }
  return { today: byDay.get(today) ?? 0, week, month, streak, byDay }
}

/** Itens do plano ativo previstos para um dia (com minutos). */
export function itemsOn(schedule: Schedule, date: string): { itemId: string; itemCode?: string; title?: string; minutes: number }[] {
  const out: { itemId: string; itemCode?: string; title?: string; minutes: number }[] = []
  for (const e of schedule.entries) {
    const min = e.segments.filter((s) => s.date === date).reduce((a, s) => a + s.minutes, 0)
    if (min > 0) out.push({ itemId: e.item.id, itemCode: e.item.itemCode, title: e.item.title, minutes: min })
  }
  return out
}

/**
 * Dia perdido: ontem era dia de estudo, havia conteúdo previsto e não houve nenhuma sessão.
 * Retorna os minutos de conteúdo que ficaram para trás (0 = nada perdido).
 */
export function missedYesterday(opts: { schedule: Schedule; sessions: SessionLike[]; today: string; studyDays: number[]; planStart: string }): number {
  const y = addDays(opts.today, -1)
  if (y < opts.planStart || !opts.studyDays.includes(weekday(y))) return 0
  if ((minutesByDay(opts.sessions).get(y) ?? 0) > 0) return 0
  return itemsOn(opts.schedule, y).reduce((a, i) => a + i.minutes, 0)
}

/** Para "Dividir": horas extras por semana para diluir o atraso nas semanas de conteúdo que restam. */
export function extraHoursToSplit(missedMin: number, schedule: Schedule, today: string): number {
  const weeksLeft = schedule.weeks.filter((w) => w.phase === 'conteudo' && w.end >= today).length || 1
  return Math.max(0.5, Math.ceil((missedMin / 60 / weeksLeft) * 2) / 2)
}

export function fmtMin(min: number): string {
  const m = Math.round(min)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`
}
