import { useEffect, useMemo, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { usePlan } from './usePlan'
import { evidenceByItem, progressFor, type PlanProg } from '../../data/planProgress'
import { autoStatus, planPace, type Pace } from '../../domain/planProgress'
import { setItemStatus, type TPlanItem } from '../../data/plan'
import { todayISO } from '../../lib/dates'

/** Plano + progresso de cada item pelo que foi feito + ritmo (adiantado/atrasado). Atualiza o status sozinho (RF-22). */
export function usePlanProgress() {
  const p = usePlan()
  const ev = useLiveQuery(evidenceByItem, [])
  const prog: PlanProg | undefined = useMemo(() => (p.items && ev ? progressFor(p.items, ev) : undefined), [p.items, ev])
  const pace: Pace | undefined = useMemo(() => (p.schedule && prog && p.plan ? planPace(p.schedule, prog, todayISO(), p.plan.startDate) : undefined), [p.schedule, prog, p.plan])
  const busy = useRef(false)
  useEffect(() => {
    if (!prog || !p.items || busy.current) return
    const todo = (p.items as TPlanItem[]).map((it) => ({ it, to: autoStatus(it.status, prog.get(it.id)!) })).filter((x) => x.to)
    if (!todo.length) return
    busy.current = true
    void (async () => {
      for (const { it, to } of todo) await setItemStatus(it, to!, `${it.title ?? 'Item'} (pelo que você leu e respondeu)`)
      busy.current = false
    })()
  }, [prog, p.items])
  return { ...p, prog, pace }
}
