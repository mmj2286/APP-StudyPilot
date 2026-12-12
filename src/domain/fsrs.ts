import { fsrs, generatorParameters, createEmptyCard, Rating, State, type Card as FCard, type Grade } from 'ts-fsrs'

/** Estado de agendamento salvo em cardStates (TD-20). */
export type SchedState = {
  due: string; stability: number; difficulty: number; elapsedDays: number; scheduledDays: number
  reps: number; lapses: number; learningSteps: number; state: 'new' | 'learning' | 'review' | 'relearning'; lastReview?: string
}
export type Grade4 = 1 | 2 | 3 | 4
export const GRADE_LABEL: Record<Grade4, string> = { 1: 'Errei', 2: 'Difícil', 3: 'Bom', 4: 'Fácil' }

const STATE_NAME = { [State.New]: 'new', [State.Learning]: 'learning', [State.Review]: 'review', [State.Relearning]: 'relearning' } as const
const STATE_NUM = { new: State.New, learning: State.Learning, review: State.Review, relearning: State.Relearning } as const

export function scheduler(retention = 0.9) {
  return fsrs(generatorParameters({ request_retention: retention, enable_fuzz: true, enable_short_term: true, learning_steps: ['1m', '10m'], relearning_steps: ['10m'] }))
}

export function toFsrs(s: SchedState | undefined, now: Date): FCard {
  if (!s) return createEmptyCard(now)
  return {
    due: new Date(s.due), stability: s.stability, difficulty: s.difficulty, elapsed_days: s.elapsedDays, scheduled_days: s.scheduledDays,
    reps: s.reps, lapses: s.lapses, learning_steps: s.learningSteps ?? 0, state: STATE_NUM[s.state], last_review: s.lastReview ? new Date(s.lastReview) : undefined,
  }
}

export function fromFsrs(c: FCard): SchedState {
  return {
    due: c.due.toISOString(), stability: c.stability, difficulty: c.difficulty, elapsedDays: c.elapsed_days, scheduledDays: c.scheduled_days,
    reps: c.reps, lapses: c.lapses, learningSteps: c.learning_steps, state: STATE_NAME[c.state], lastReview: c.last_review ? new Date(c.last_review).toISOString() : undefined,
  }
}

/** Próximo estado para a nota dada. */
export function review(s: SchedState | undefined, grade: Grade4, now: Date, retention = 0.9): SchedState {
  const r = scheduler(retention).next(toFsrs(s, now), now, grade as unknown as Grade)
  return fromFsrs(r.card)
}

/** Intervalo previsto de cada botão (para mostrar "Bom · 10 min"). */
export function previews(s: SchedState | undefined, now: Date, retention = 0.9): Record<Grade4, string> {
  const rec = scheduler(retention).repeat(toFsrs(s, now), now)
  const out = {} as Record<Grade4, string>
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const) out[g as Grade4] = fmtInterval(rec[g].card.due.getTime() - now.getTime())
  return out
}

export function fmtInterval(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000))
  if (min < 60) return `${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h`
  const d = Math.round(h / 24)
  if (d < 31) return `${d} d`
  const mo = Math.round(d / 30)
  return mo < 12 ? `${mo} m` : `${(d / 365).toFixed(1).replace('.', ',')} a`
}

/** Retenção estimada agora (0–1) de um cartão já visto; undefined se novo. */
export function retrievability(s: SchedState | undefined, now: Date, sch = scheduler()): number | undefined {
  if (!s || s.state === 'new') return undefined
  const r = sch.get_retrievability(toFsrs(s, now), now, false)
  return typeof r === 'number' && Number.isFinite(r) ? r : undefined
}
