import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowUp, CalendarClock, Flag, Plus } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { NumberField } from '../../ui/NumberField'
import { usePlanProgress } from './usePlanProgress'
import { PaceCard, StageChip } from './PaceCard'
import type { PlanProg } from '../../data/planProgress'
import { EmptyData } from './EmptyData'
import { Badge, fmtH } from '../library/LibraryPage'
import { changePlan, reorder, savePlanItem, setItemStatus, statusLabel, ACTIVE_ID, type TPlanItem } from '../../data/plan'
import { listBibItems } from '../../data/library'
import { moveItem, moveItemToWeek, type Schedule, type Week } from '../../domain/planSchedule'
import { addDays, daysBetween, fmtDate, todayISO } from '../../lib/dates'
import { db } from '../../data/db'
import { PlanItem } from '../../schemas/entities'
import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { summariesForItem } from '../../data/summaries'

type Tab = 'semanas' | 'lista' | 'original' | 'historico'
const TABS: [Tab, string][] = [['semanas', 'Semanas'], ['lista', 'Ordem'], ['original', 'Planilha'], ['historico', 'Histórico']]
const STATUS_TONE: Record<string, 'ok' | 'warn' | 'bad' | undefined> = { concluido: 'ok', em_andamento: 'warn', revisao_necessaria: 'bad' }

export function PlanPage() {
  const p = usePlanProgress()
  const [tab, setTab] = useState<Tab>('semanas')
  const [open, setOpen] = useState<TPlanItem | null>(null)
  const [adding, setAdding] = useState(false)
  const [confirmResched, setConfirmResched] = useState(false)
  const today = todayISO()

  const purpose = 'O que estudar em cada semana até a prova. Ajuste à vontade: as datas se recalculam.'
  if (p.loading) return <Page title="Plano de estudos" purpose={purpose} />
  if (!p.plan || !p.schedule) return <Page title="Plano de estudos" purpose={purpose}><EmptyData what="plano" /></Page>
  const { plan, schedule } = p
  const started = today >= plan.startDate
  const origContentEnd = (() => {
    const ws = (p.origWeeks ?? []).filter((w) => (w.hoursContent as number) > 0)
    return ws.length ? (ws.at(-1)!.end as string) : undefined
  })()
  const delta = origContentEnd ? daysBetween(origContentEnd, schedule.contentEnd) : 0

  async function reschedule() {
    const from = today < plan.startDate ? plan.startDate : today
    await changePlan({ resumeDate: from }, `Reprogramado a partir de ${fmtDate(from, true)}: concluídos ficaram, o restante foi redistribuído.`)
    setConfirmResched(false)
  }

  return (
    <Page title="Plano de estudos" purpose={purpose}>
      {p.pace && p.prog && <PaceCard pace={p.pace} schedule={schedule} prog={p.prog} planStart={plan.startDate} />}
      <Card className="mb-4 space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Info label="Início" value={fmtDate(plan.startDate, true)} />
          <Info label="Conteúdo novo" value={`${fmtH(schedule.totalMin)} no total`} />
          <Info label="Fim do conteúdo" value={fmtDate(schedule.contentEnd, true)}
            hint={origContentEnd ? `planilha: ${fmtDate(origContentEnd, true)} (${delta === 0 ? 'igual' : delta > 0 ? `+${delta} dias` : `${delta} dias`})` : undefined} />
          <Info label="Revisão final" value={plan.finalReviewStart ? `${fmtDate(plan.finalReviewStart)} a ${fmtDate(plan.endDate ?? plan.finalReviewStart)}` : '—'} />
        </div>
        <NumberField label="Conteúdo novo por semana (h)" hint="Do seu total de 21 h; o resto é revisão, questões, inglês e erros." value={plan.contentHoursPerWeek ?? 12} step={1} min={4} max={30}
          onChange={(v) => changePlan({ contentHoursPerWeek: v }, `Conteúdo novo por semana: ${v} h.`)} />
        {(plan.milestones ?? []).map((m) => (
          <p key={m.date + m.text} className="flex gap-2 rounded-xl bg-amber/10 px-3 py-2 text-sm"><Flag size={16} className="mt-0.5 shrink-0 text-amber" aria-hidden /><span><b>{fmtDate(m.date, true)}</b> — {m.text}</span></p>
        ))}
        {started && (
          <button type="button" onClick={() => setConfirmResched(true)} className={btnSecondary}><CalendarClock size={18} aria-hidden /> Reprogramar a partir de hoje</button>
        )}
      </Card>

      <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-medium ${tab === k ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{label}</button>
        ))}
      </div>

      {tab === 'semanas' && <WeeksView schedule={schedule} today={today} onOpen={setOpen} prog={p.prog} />}
      {tab === 'lista' && (
        <ListView schedule={schedule} items={p.items ?? []} onOpen={setOpen} onAdd={() => setAdding(true)} />
      )}
      {tab === 'original' && <OriginalView weeks={p.origWeeks ?? []} />}
      {tab === 'historico' && (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {[...(plan.history ?? [])].reverse().map((h, i) => (
              <li key={i} className="px-4 py-3 text-sm"><p className="text-xs text-muted">{new Date(h.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p><p>{h.text}</p></li>
            ))}
          </ul>
        </Card>
      )}

      {open && <PlanItemSheet prog={p.prog} item={open} schedule={schedule} originalStart={open.itemCode ? p.originalStart.get(open.itemCode) : undefined} items={p.items ?? []} onClose={() => setOpen(null)} />}
      {adding && <AddToPlanSheet items={p.items ?? []} onClose={() => setAdding(false)} />}
      {confirmResched && (
        <Sheet title="Reprogramar a partir de hoje?" onClose={() => setConfirmResched(false)}>
          <p className="text-[0.95rem]">Os itens concluídos ficam onde estão. Os demais passam a ser distribuídos a partir de hoje, na mesma ordem, com {plan.contentHoursPerWeek ?? 12} h por semana. O plano original da planilha não muda.</p>
          <button type="button" onClick={reschedule} className={`${btnPrimary} mt-5`}>Reprogramar</button>
          <button type="button" onClick={() => setConfirmResched(false)} className={`${btnSecondary} mt-2`}>Cancelar</button>
        </Sheet>
      )}
    </Page>
  )
}

function Info({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div><p className="text-xs text-muted">{label}</p><p className="font-semibold text-ink">{value}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
}

function WeeksView({ schedule, today, onOpen, prog }: { schedule: Schedule; today: string; onOpen: (i: TPlanItem) => void; prog?: PlanProg }) {
  const byId = new Map(schedule.entries.map((e) => [e.item.id, e.item as TPlanItem]))
  const content = schedule.weeks.filter((w) => w.phase === 'conteudo')
  const quest = schedule.weeks.filter((w) => w.phase === 'questoes')
  const final = schedule.weeks.filter((w) => w.phase === 'revisao_final')
  const isNow = (w: Week) => today >= w.start && today <= w.end
  return (
    <div className="space-y-3">
      {content.map((w) => (
        <Card key={w.number} className={`p-4 ${isNow(w) ? 'border-navy ring-2 ring-navy/20' : ''}`}>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="font-semibold">Semana {w.number} <span className="font-normal text-muted">· {fmtDate(w.start)}–{fmtDate(w.end)}</span></p>
            {isNow(w) ? <Badge>esta semana</Badge> : <span className="text-xs text-muted">{fmtH(w.contentMin)}</span>}
          </div>
          <ul className="space-y-1">
            {w.byItem.map(({ itemId, minutes }) => {
              const it = byId.get(itemId)!
              return (
                <li key={itemId}>
                  <button type="button" onClick={() => onOpen(it)} className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-1 text-left text-[0.92rem]">
                    <span className={`min-w-0 flex-1 truncate ${it.status === 'concluido' ? 'text-muted line-through' : ''}`}>{it.title}</span>
                    <StageChip p={prog?.get(it.id)} />
                    <span className="shrink-0 text-xs text-muted">{fmtH(minutes)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
      {quest.length > 0 && (
        <Card className="border-dashed p-4">
          <p className="font-semibold">Semanas {quest[0]!.number}–{quest.at(-1)!.number} · Questões e simulados</p>
          <p className="text-sm text-muted">{fmtDate(quest[0]!.start, true)} a {fmtDate(quest.at(-1)!.end, true)} — questões por matéria, 1 simulado por semana e revisão dos erros nos resumos.</p>
        </Card>
      )}
      {final.length > 0 && (
        <Card className="border-dashed p-4">
          <p className="font-semibold">Revisão final</p>
          <p className="text-sm text-muted">{fmtDate(final[0]!.start, true)} a {fmtDate(final.at(-1)!.end, true)} — cartões vencidos, caderno de erros e 1 simulado completo cronometrado.</p>
        </Card>
      )}
    </div>
  )
}

function ListView({ schedule, items, onOpen, onAdd }: { schedule: Schedule; items: TPlanItem[]; onOpen: (i: TPlanItem) => void; onAdd: () => void }) {
  const live = schedule.entries
  return (
    <>
      <p className="mb-2 text-sm text-muted">Use as setas para mudar a ordem; as datas seguintes se ajustam.</p>
      <Card className="p-0">
        <ul className="divide-y divide-line">
          {live.map((e, k) => {
            const it = e.item as TPlanItem
            return (
              <li key={it.id} className="flex items-center gap-1 py-1 pl-3 pr-1">
                <button type="button" onClick={() => onOpen(it)} className="min-w-0 flex-1 py-2 text-left">
                  <span className="flex items-baseline gap-2"><span className="truncate text-[0.92rem]">{it.title}</span></span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    {fmtDate(e.start)}–{fmtDate(e.end)} · {fmtH(e.minutes)}
                    {it.status !== 'nao_iniciado' && <Badge tone={STATUS_TONE[it.status]}>{statusLabel[it.status]}</Badge>}
                  </span>
                </button>
                <button type="button" aria-label={`Subir ${it.title}`} disabled={k === 0} onClick={() => reorder(moveItem(items, it.id, -1), `${it.title} subiu na ordem.`)}
                  className="flex h-11 w-10 items-center justify-center rounded-lg text-navy disabled:opacity-25"><ArrowUp size={18} /></button>
                <button type="button" aria-label={`Descer ${it.title}`} disabled={k === live.length - 1} onClick={() => reorder(moveItem(items, it.id, 1), `${it.title} desceu na ordem.`)}
                  className="flex h-11 w-10 items-center justify-center rounded-lg text-navy disabled:opacity-25"><ArrowDown size={18} /></button>
              </li>
            )
          })}
        </ul>
      </Card>
      <button type="button" onClick={onAdd} className={`${btnSecondary} mt-3`}><Plus size={18} aria-hidden /> Incluir item da Biblioteca no plano</button>
    </>
  )
}

function OriginalView({ weeks }: { weeks: Record<string, unknown>[] }) {
  return (
    <>
      <p className="mb-2 text-sm text-muted">Cronograma da planilha, guardado como veio (não muda quando você ajusta o plano).</p>
      <div className="space-y-2">
        {weeks.map((w) => (
          <Card key={w.id as string} className="p-4">
            <p className="text-sm font-semibold">Sem. {w.weekNumber as number} <span className="font-normal text-muted">· {fmtDate(w.start as string, true)}–{fmtDate(w.end as string)} · {w.phase as string}</span></p>
            <p className="mt-1 text-sm">{w.originalText as string}</p>
            <p className="mt-1 text-xs text-muted">{w.hoursContent as number} h conteúdo · {w.hoursEnglish as number} h inglês · {w.hoursReview as number} h revisão</p>
          </Card>
        ))}
      </div>
    </>
  )
}

function PlanItemSheet({ item: initial, schedule, originalStart, items, onClose, prog }: { item: TPlanItem; schedule: Schedule; originalStart?: string; items: TPlanItem[]; onClose: () => void; prog?: PlanProg }) {
  const item = items.find((i) => i.id === initial.id) ?? initial
  const entry = schedule.entries.find((e) => e.item.id === item.id)
  const label = item.title ?? ''
  const weeks = schedule.weeks.filter((w) => w.phase === 'conteudo')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const diff = entry && originalStart ? daysBetween(originalStart, entry.start) : null
  const sums = useLiveQuery(() => (item.itemCode ? summariesForItem(item.itemCode) : Promise.resolve([])), [item.itemCode]) ?? []

  async function setHours(h: number) {
    await savePlanItem(item.id, { estimatedMin: Math.round(h * 60) })
    await changePlan({}, `${item.title}: ${String(h).replace('.', ',')} h previstas.`)
  }
  async function moveTo(weekStart: string) {
    const w = weeks.find((x) => x.start === weekStart)
    await reorder(moveItemToWeek(items, schedule, item.id, weekStart), `${item.title} movido para a semana ${w?.number ?? ''} (${fmtDate(weekStart)}).`)
    onClose()
  }
  async function remove() {
    await savePlanItem(item.id, { deletedAt: new Date().toISOString() })
    await changePlan({}, `${item.title} retirado do plano (continua na Biblioteca).`)
    onClose()
  }

  return (
    <Sheet title={label} onClose={onClose}>
      <Card className="mb-4 space-y-1 p-4 text-sm">
        {entry && <p><span className="text-muted">Plano atual:</span> {fmtDate(entry.start, true)} → {fmtDate(entry.end, true)}</p>}
        {prog?.get(item.id) && (() => { const g = prog.get(item.id)!; return <p><span className="text-muted">Feito:</span> {g.sections ? `${g.read}/${g.sections} seções lidas` : 'sem resumo'}{g.cards ? ` · ${g.seen}/${g.cards} cartões respondidos` : ''} <StageChip p={g} /></p> })()}
        {originalStart && <p><span className="text-muted">Planilha original:</span> semana de {fmtDate(originalStart, true)}{diff !== null && ` (${diff === 0 ? 'mesma data' : diff > 0 ? `${diff} dias depois` : `${-diff} dias antes`})`}</p>}
      </Card>

      {sums.map((s) => (
        <Link key={s.id} to={`/resumo/${s.id}`} className="mb-2 flex min-h-[48px] items-center gap-2 rounded-xl bg-navy px-4 text-[0.95rem] font-semibold text-paper">
          <BookOpen size={18} aria-hidden /> <span className="min-w-0 flex-1 truncate">Ler: {s.title}</span>
        </Link>
      ))}
      <p className="mb-2 mt-4 text-sm font-medium">Situação</p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {(['nao_iniciado', 'em_andamento', 'concluido', 'revisao_necessaria'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={item.status === s} onClick={() => setItemStatus(item, s, item.title ?? 'Item')}
            className={`min-h-[44px] rounded-xl px-3 text-sm font-medium ${item.status === s ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{statusLabel[s]}</button>
        ))}
      </div>

      <NumberField label="Horas previstas" hint="Mudar as horas recalcula as datas seguintes." value={item.estimatedMin / 60} step={0.5} min={0.5} max={200} onChange={setHours} />

      <label className="mt-4 block text-sm font-medium">Mover para a semana
        <select className={field} value="" onChange={(e) => e.target.value && moveTo(e.target.value)}>
          <option value="">Escolha…</option>
          {weeks.map((w) => <option key={w.start} value={w.start}>Semana {w.number} · {fmtDate(w.start)}–{fmtDate(w.end)}</option>)}
          <option value={addDays(weeks.at(-1)?.end ?? schedule.contentEnd, 1)}>Para o fim do conteúdo</option>
        </select>
      </label>
      <p className="mt-1 text-xs text-muted">O item passa a começar naquela semana; os seguintes andam para depois.</p>

      {!confirmRemove ? (
        <button type="button" onClick={() => setConfirmRemove(true)} className="mt-5 min-h-[44px] w-full text-sm font-medium text-bad">Retirar do plano</button>
      ) : (
        <div className="mt-5 rounded-xl border border-bad/30 bg-bad/5 p-3">
          <p className="text-sm">Retirar <b>{item.title}</b> do plano? Ele continua na Biblioteca e pode ser incluído de novo.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setConfirmRemove(false)} className={btnSecondary}>Cancelar</button>
            <button type="button" onClick={remove} className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-bad px-4 text-[0.95rem] font-semibold text-white">Retirar</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function AddToPlanSheet({ items, onClose }: { items: TPlanItem[]; onClose: () => void }) {
  const bib = useLiveQuery(listBibItems, []) ?? []
  const inPlan = new Map(items.map((i) => [i.itemCode, i]))
  const candidates = bib.filter((b) => !b.deletedAt && (!inPlan.has(b.itemCode) || inPlan.get(b.itemCode)!.deletedAt))
  const [code, setCode] = useState('')
  const [hours, setHours] = useState(4)
  const chosen = useMemo(() => candidates.find((c) => c.itemCode === code), [candidates, code])

  async function add() {
    if (!chosen) return
    const now = new Date().toISOString()
    const existing = inPlan.get(chosen.itemCode)
    const order = Math.max(0, ...items.filter((i) => !i.deletedAt).map((i) => i.order ?? 0)) + 10
    const row = PlanItem.parse({
      ...(existing ?? { id: `ativo-${chosen.itemCode}`, createdAt: now, actualMin: 0 }),
      deletedAt: undefined, updatedAt: now, planVersionId: ACTIVE_ID, itemCode: chosen.itemCode, title: chosen.title, activityType: 'leitura',
      plannedDate: now.slice(0, 10), estimatedMin: Math.round(hours * 60), status: 'nao_iniciado', order,
    })
    await db.planItems.put(row)
    await changePlan({}, `${chosen.title} incluído no fim do plano (${hours} h).`)
    onClose()
  }

  return (
    <Sheet title="Incluir item no plano" onClose={onClose}>
      {candidates.length === 0 ? <p className="text-sm text-muted">Todos os itens da Biblioteca já estão no plano.</p> : (
        <>
          <label className="block text-sm font-medium">Item da Biblioteca
            <select className={field} value={code} onChange={(e) => setCode(e.target.value)}>
              <option value="">Escolha…</option>
              {candidates.map((c) => <option key={c.id} value={c.itemCode}>{c.title}</option>)}
            </select>
          </label>
          <div className="mt-4"><NumberField label="Horas previstas" value={hours} step={0.5} min={0.5} max={200} onChange={setHours} /></div>
          <button type="button" disabled={!chosen} onClick={add} className={`${btnPrimary} mt-5`}>Incluir no fim do plano</button>
          <p className="mt-2 text-center text-xs text-muted">Depois, use "Mover para a semana" para colocá-lo onde quiser.</p>
        </>
      )}
    </Sheet>
  )
}
