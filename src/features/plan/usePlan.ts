import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ACTIVE_ID, ORIGINAL_ID, getPlan, listPlanItems, listPlanWeeks } from '../../data/plan'
import { getSettings } from '../../data/settings'
import { buildSchedule } from '../../domain/planSchedule'

/** Plano ativo + datas calculadas + plano original (para comparar). */
export function usePlan() {
  const data = useLiveQuery(async () => {
    const [plan, items, original, origItems, origWeeks, settings] = await Promise.all([
      getPlan(ACTIVE_ID), listPlanItems(ACTIVE_ID), getPlan(ORIGINAL_ID), listPlanItems(ORIGINAL_ID), listPlanWeeks(ORIGINAL_ID), getSettings(),
    ])
    return { plan, items, original, origItems, origWeeks, studyDays: settings.studyDays }
  }, [])
  const schedule = useMemo(() => (data?.plan ? buildSchedule(data.plan, data.items, data.studyDays) : null), [data])
  /** data original (semana da planilha) em que cada item começava */
  const originalStart = useMemo(() => {
    const m = new Map<string, string>()
    for (const it of data?.origItems ?? []) if (it.itemCode && !m.has(it.itemCode)) m.set(it.itemCode, it.plannedDate)
    return m
  }, [data])
  return { loading: data === undefined, ...data, schedule, originalStart }
}
