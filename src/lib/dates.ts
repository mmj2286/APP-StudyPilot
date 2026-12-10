/** Datas do plano (spec: início do plano ativo em 04/01/2027). */
export const PLAN_START = '2027-01-04'

/** Dias inteiros entre duas datas YYYY-MM-DD (b - a). */
export function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)
  return Math.round(ms / 86_400_000)
}

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Situação do plano em relação ao início: contagem regressiva ou semana/dia corrente. */
export function planStatus(today: string, start: string = PLAN_START):
  | { kind: 'before'; daysToStart: number }
  | { kind: 'running'; week: number; day: number } {
  const diff = daysBetween(start, today)
  if (diff < 0) return { kind: 'before', daysToStart: -diff }
  return { kind: 'running', week: Math.floor(diff / 7) + 1, day: (diff % 7) + 1 }
}
