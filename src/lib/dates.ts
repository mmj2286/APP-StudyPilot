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

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 0 = domingo … 6 = sábado */
export function weekday(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay()
}

/** Segunda-feira da semana da data. */
export function mondayOf(iso: string): string {
  return addDays(iso, -((weekday(iso) + 6) % 7))
}

/** "04/01" ou "04/01/27" */
export function fmtDate(iso: string, withYear = false): string {
  const [y, m, d] = iso.split('-')
  return withYear ? `${d}/${m}/${y!.slice(2)}` : `${d}/${m}`
}
