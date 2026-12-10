import { addDays, mondayOf, weekday } from '../lib/dates'

export type SchedItem = {
  id: string
  order?: number
  itemCode?: string
  title?: string
  estimatedMin: number
  status: string
  plannedDate?: string
  completedAt?: string
  deletedAt?: string
}
export type SchedPlan = {
  startDate: string
  contentHoursPerWeek?: number
  resumeDate?: string
  finalReviewStart?: string
  endDate?: string
}
export type Segment = { itemId: string; date: string; minutes: number }
export type Entry = { item: SchedItem; start: string; end: string; minutes: number; segments: Segment[] }
export type WeekPhase = 'conteudo' | 'questoes' | 'revisao_final'
export type Week = { number: number; start: string; end: string; phase: WeekPhase; byItem: { itemId: string; minutes: number }[]; contentMin: number }
export type Schedule = { entries: Entry[]; weeks: Week[]; contentEnd: string; totalMin: number; weeklyMin: number }

export const DEFAULT_CONTENT_HOURS = 12
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

export function sortItems<T extends SchedItem>(items: T[]): T[] {
  return items.filter((i) => !i.deletedAt).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

/**
 * Distribui os itens (na ordem) pelos dias de estudo, com a capacidade semanal de conteúdo novo.
 * Função pura: as datas do plano ativo são sempre recalculadas a partir daqui (TD-18).
 */
export function buildSchedule(plan: SchedPlan, items: SchedItem[], studyDays: number[] = ALL_DAYS): Schedule {
  const days = studyDays.length ? studyDays : ALL_DAYS
  const weeklyMin = (plan.contentHoursPerWeek ?? DEFAULT_CONTENT_HOURS) * 60
  const dailyCap = weeklyMin / days.length
  const ordered = sortItems(items)
  const entries: Entry[] = []

  let day = plan.resumeDate && plan.resumeDate > plan.startDate ? plan.resumeDate : plan.startDate
  let used = 0
  const nextDay = () => {
    day = addDays(day, 1)
    used = 0
  }

  for (const item of ordered) {
    if (plan.resumeDate && item.status === 'concluido') {
      const d = item.completedAt?.slice(0, 10) ?? item.plannedDate ?? plan.startDate
      entries.push({ item, start: d, end: d, minutes: item.estimatedMin, segments: [{ itemId: item.id, date: d, minutes: item.estimatedMin }] })
      continue
    }
    let left = item.estimatedMin
    const segments: Segment[] = []
    if (left <= 0) {
      entries.push({ item, start: day, end: day, minutes: 0, segments })
      continue
    }
    let guard = 0
    while (left > 1e-6 && guard++ < 5000) {
      if (!days.includes(weekday(day)) || dailyCap - used < 1e-6) {
        nextDay()
        continue
      }
      const take = Math.min(left, dailyCap - used)
      segments.push({ itemId: item.id, date: day, minutes: take })
      used += take
      left -= take
    }
    entries.push({ item, start: segments[0]!.date, end: segments.at(-1)!.date, minutes: item.estimatedMin, segments })
  }

  const contentEnd = entries.reduce((m, e) => (e.end > m ? e.end : m), plan.startDate)
  const firstMonday = mondayOf(plan.startDate)
  const lastDay = plan.endDate && plan.endDate > contentEnd ? plan.endDate : addDays(mondayOf(contentEnd), 6)
  const weeks: Week[] = []
  for (let s = firstMonday, n = 1; s <= lastDay; s = addDays(s, 7), n++) {
    const e = addDays(s, 6)
    const map = new Map<string, number>()
    for (const en of entries) for (const sg of en.segments) if (sg.date >= s && sg.date <= e) map.set(sg.itemId, (map.get(sg.itemId) ?? 0) + sg.minutes)
    const byItem = [...map].map(([itemId, minutes]) => ({ itemId, minutes }))
    const contentMin = byItem.reduce((a, b) => a + b.minutes, 0)
    const phase: WeekPhase = plan.finalReviewStart && s >= plan.finalReviewStart ? 'revisao_final' : s > contentEnd ? 'questoes' : 'conteudo'
    weeks.push({ number: n, start: s, end: e, phase, byItem, contentMin })
  }
  return { entries, weeks, contentEnd, totalMin: ordered.reduce((a, i) => a + i.estimatedMin, 0), weeklyMin }
}

/** Nova ordem após mover um item para cima/baixo (retorna pares id → order). */
export function moveItem(items: SchedItem[], id: string, dir: -1 | 1): Map<string, number> {
  const list = sortItems(items)
  const i = list.findIndex((x) => x.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return new Map()
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  return renumber(list)
}

/** Move o item para antes do primeiro item que começa na semana indicada (ou para o fim). */
export function moveItemToWeek(items: SchedItem[], schedule: Schedule, id: string, weekStart: string): Map<string, number> {
  const list = sortItems(items).filter((x) => x.id !== id)
  const moving = items.find((x) => x.id === id)
  if (!moving) return new Map()
  const startOf = new Map(schedule.entries.map((e) => [e.item.id, e.start]))
  const idx = list.findIndex((x) => (startOf.get(x.id) ?? '') >= weekStart)
  list.splice(idx < 0 ? list.length : idx, 0, moving)
  return renumber(list)
}

function renumber(list: SchedItem[]): Map<string, number> {
  const out = new Map<string, number>()
  list.forEach((x, k) => {
    if ((x.order ?? -1) !== (k + 1) * 10) out.set(x.id, (k + 1) * 10)
  })
  return out
}
