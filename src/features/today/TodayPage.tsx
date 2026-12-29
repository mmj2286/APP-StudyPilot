import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertTriangle, CalendarClock, Flame, HardDriveDownload, Layers, ListChecks, Play, Zap } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnSecondary } from '../../ui/Sheet'
import { planStatus, todayISO, fmtDate } from '../../lib/dates'
import { countStudyRecords } from '../../data/backup'
import { getMeta, getSettings } from '../../data/settings'
import { needsBackupReminder } from '../../domain/backupReminder'
import { BLOCK_INFO, extraHoursToSplit, fmtMin, itemsOn, missedYesterday, splitDay, totals } from '../../domain/day'
import { usePlanProgress } from '../plan/usePlanProgress'
import { PaceCard } from '../plan/PaceCard'
import { listSessions } from '../../data/sessions'
import { studyCounts, listCards } from '../../data/cards'
import { changePlan } from '../../data/plan'
import { blockElapsedSec, fmtClock, startGuided, useGuided } from '../../lib/guided'
import { getDevice } from '../../data/device'
import { db } from '../../data/db'

const CHOICES = [30, 60, 120, 180]
const dismissKey = (d: string) => `studypilot.perdido.${d}`
function dismissed(d: string) {
  try { return localStorage.getItem(dismissKey(d)) === '1' } catch { return false }
}
function dismiss(d: string) {
  try { localStorage.setItem(dismissKey(d), '1') } catch { /* ignore */ }
}

export function TodayPage() {
  const today = todayISO()
  const status = planStatus(today)
  const navigate = useNavigate()
  const guided = useGuided()
  const { plan, schedule, studyDays, pace, prog } = usePlanProgress()
  const data = useLiveQuery(async () => {
    const [meta, settings, n, sessions0, counts, cards, device, bibCount, actLogs, actNotes] = await Promise.all([getMeta(), getSettings(), countStudyRecords(), listSessions(), studyCounts(), listCards(), getDevice(), db.bibItems.count(),
      db.reviewLogs.where('reviewedAt').aboveOrEqual(new Date(Date.now() - 3 * 86400_000).toISOString()).toArray(), db.userNotes.toArray()])
    // estudo livre (cartões respondidos ou seções lidas fora do cronômetro) também conta como dia estudado
    const actDays = new Set([...(actLogs as unknown as { reviewedAt: string }[]).map((l) => todayISO(new Date(l.reviewedAt))), ...(actNotes as unknown as { kind: string; updatedAt: string }[]).filter((x) => x.kind === 'lida').map((x) => todayISO(new Date(x.updatedAt)))])
    const sessions = sessions0
    const activity = [...sessions0, ...[...actDays].map((d) => ({ start: `${d}T12:00:00`, end: `${d}T12:01:00`, durationMin: 1, block: 'extra' as const, isExtra: true, id: `act-${d}`, createdAt: d, updatedAt: d } as unknown as (typeof sessions0)[number]))]
    return {
      settings, sessions, activity, counts, cards, firstUse: bibCount === 0 && !device.sync?.enabled,
      reminder: needsBackupReminder({ now: new Date(), lastExportAt: meta.lastExportAt, reminderDays: settings.backupReminderDays, studyRecordCount: n }),
    }
  }, [])
  const defaultMin = data ? Math.round(data.settings.hoursPerDay * 60) : 180
  const [chosen, setChosen] = useState<number | null>(null)
  const minutes = chosen ?? defaultMin
  const [hidden, setHidden] = useState(false)

  const header = status.kind === 'before' ? `Faltam ${status.daysToStart} dias para o início do plano (04/01/2027).` : `Semana ${status.week}, dia ${status.day} do plano.`
  const t = totals(data?.sessions ?? [], today)
  const todays = schedule ? itemsOn(schedule, today) : []
  const nextItem = todays[0] ?? (schedule ? (() => {
    const e = schedule.entries.find((x) => x.item.status !== 'concluido')
    return e ? { itemId: e.item.id, itemCode: e.item.itemCode, title: e.item.title, minutes: 0, start: e.start } : undefined
  })() : undefined)
  const missed = schedule && plan && data && !hidden && !dismissed(today)
    ? missedYesterday({ schedule, sessions: data.activity, today, studyDays: studyDays ?? [0, 1, 2, 3, 4, 5, 6], planStart: plan.startDate })
    : 0
  const draftsToday = nextItem?.itemCode ? (data?.cards ?? []).filter((c) => c.validation === 'rascunho' && c.itemCode === nextItem.itemCode).length : 0

  const alerts: { icon: typeof AlertTriangle; text: string; to: string }[] = []
  if (data?.reminder.due) alerts.push({ icon: HardDriveDownload, text: data.reminder.daysSince === null ? 'Você ainda não fez backup.' : `Último backup há ${data.reminder.daysSince} dias.`, to: '/ajustes' })
  if ((data?.counts.due ?? 0) > 0) alerts.push({ icon: Layers, text: `${data!.counts.due} cartões vencidos para revisar.`, to: '/estudar' })
  if (draftsToday > 0) alerts.push({ icon: ListChecks, text: `${draftsToday} rascunhos de ${nextItem!.title} para validar.`, to: `/estudar/validar?item=${nextItem!.itemCode}` })

  function start() {
    startGuided(minutes, { itemCode: nextItem?.itemCode, planItemId: nextItem?.itemId })
    navigate('/hoje/sessao')
  }
  async function resolveMissed(kind: 'recuperar' | 'empurrar' | 'dividir') {
    dismiss(today)
    setHidden(true)
    if (kind === 'recuperar') {
      startGuided(Math.min(240, minutes + 60), { itemCode: nextItem?.itemCode, planItemId: nextItem?.itemId })
      navigate('/hoje/sessao')
    } else if (kind === 'empurrar') {
      await changePlan({ resumeDate: today }, `Dia perdido (${fmtDate(today)}): plano empurrado a partir de hoje.`)
    } else if (schedule && plan) {
      const extra = extraHoursToSplit(missed, schedule, today)
      const h = (plan.contentHoursPerWeek ?? 12) + extra
      await changePlan({ resumeDate: today, contentHoursPerWeek: h }, `Dia perdido (${fmtDate(today)}): atraso dividido, conteúdo novo passa a ${String(h).replace('.', ',')} h/semana.`)
    }
  }

  return (
    <Page title="Hoje" purpose={header}>
      {alerts.slice(0, 3).map((a) => (
        <Link key={a.text} to={a.to} className="mb-2 flex items-center gap-3 rounded-xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm">
          <a.icon size={18} className="shrink-0 text-amber" aria-hidden /> <span className="flex-1">{a.text}</span>
        </Link>
      ))}

      {data?.firstUse && (
        <Card className="mb-4 border-navy/30">
          <p className="font-semibold">Bem-vindo! Para começar:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li><Link to="/ajustes" className="font-medium text-navy underline">Ligue a sincronização</Link> com a sua chave do GitHub (ou restaure um backup) — a bibliografia, o plano, os resumos e os cartões chegam sozinhos.</li>
            <li>Confira em Ajustes o início (04/01/2027) e as horas por dia.</li>
            <li>No iPhone: Safari → Compartilhar → Adicionar à Tela de Início.</li>
          </ol>
          <Link to="/ajuda" className="mt-3 inline-block text-sm font-medium text-navy underline">Guia rápido de uso</Link>
        </Card>
      )}

      {missed > 0 && (
        <Card className="mb-4 border-warn/40">
          <p className="flex items-center gap-2 font-semibold"><CalendarClock size={18} className="text-warn" aria-hidden /> Ontem ficou sem estudo ({fmtMin(missed)} de conteúdo)</p>
          <p className="mt-1 text-sm text-muted">Sem culpa: escolha como seguir. O plano original da planilha não muda.</p>
          <div className="mt-3 grid gap-2">
            <button type="button" onClick={() => resolveMissed('recuperar')} className={btnSecondary}>Recuperar hoje (+1 h de estudo)</button>
            <button type="button" onClick={() => resolveMissed('empurrar')} className={btnSecondary}>Empurrar o plano a partir de hoje</button>
            <button type="button" onClick={() => resolveMissed('dividir')} className={btnSecondary}>Dividir o atraso nas próximas semanas</button>
          </div>
        </Card>
      )}

      <Card className="mb-4 bg-navy text-paper">
        {guided && guided.current < guided.blocks.length ? (
          <>
            <p className="text-sm opacity-80">Estudo de hoje em andamento</p>
            <p className="mt-1 text-lg font-semibold">{BLOCK_INFO[guided.blocks[guided.current]!.key].name} · <span className="tabular-nums">{fmtClock(blockElapsedSec(guided, guided.current))}</span></p>
            <Link to="/hoje/sessao" className="mt-3 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-paper px-4 font-semibold text-navy"><Play size={20} aria-hidden /> Continuar estudo de hoje</Link>
          </>
        ) : (
          <>
            <p className="text-sm opacity-80">Quanto tempo você tem hoje?</p>
            <div className="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Tempo de estudo hoje">
              {[...new Set([...CHOICES, defaultMin])].sort((a, b) => a - b).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={minutes === m} onClick={() => setChosen(m)}
                  className={`min-h-[44px] rounded-xl text-sm font-semibold ${minutes === m ? 'bg-paper text-navy' : 'bg-paper/15'}`}>{fmtMin(m)}</button>
              ))}
            </div>
            <button type="button" onClick={start} className="mt-3 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-paper px-4 text-base font-semibold text-navy">
              <Play size={20} aria-hidden /> Iniciar estudo de hoje
            </button>
            {guided && <p className="mt-2 text-center text-xs opacity-80">Dia concluído. Pode iniciar outra sessão se quiser.</p>}
          </>
        )}
        {nextItem && (
          <p className="mt-3 text-sm opacity-90">
            {todays.length ? 'Item de hoje: ' : status.kind === 'before' ? `Primeiro item (${fmtDate(plan?.startDate ?? today)}): ` : 'Próximo item: '}
            <b>{nextItem.title}</b>{nextItem.minutes ? ` · ${fmtMin(nextItem.minutes)}` : ''}
          </p>
        )}
      </Card>
      {pace && prog && schedule && plan && <PaceCard compact pace={pace} schedule={schedule} prog={prog} planStart={plan.startDate} />}

      <div className="mb-4 grid grid-cols-4 gap-2 text-center">
        <Stat value={fmtMin(t.today)} label={`hoje / ${fmtMin(defaultMin)}`} />
        <Stat value={fmtMin(t.week)} label="semana / 21 h" />
        <Stat value={fmtMin(t.month)} label="no mês" />
        <Stat value={String(t.streak)} label={t.streak === 1 ? 'dia seguido' : 'dias seguidos'} icon={t.streak > 0} />
      </div>

      <Link to="/estudar/sessao?modo=1min" className="mb-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm font-medium text-navy">
        <Zap size={18} aria-hidden /> Revisão de 1 minuto
      </Link>

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Como o dia é organizado ({fmtMin(minutes)})</h2>
      <ol className="space-y-2">
        {splitDay(minutes).map((b, i) => (
          <li key={b.key}>
            <Card className="flex items-start gap-4 p-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-soft text-sm font-semibold text-navy">{i + 1}</span>
              <div className="flex-1">
                <p className="font-medium">{BLOCK_INFO[b.key].name} <span className="font-normal text-muted">· {b.min} min</span></p>
                <p className="text-sm text-muted">{BLOCK_INFO[b.key].why}</p>
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </Page>
  )
}

function Stat({ value, label, icon }: { value: string; label: string; icon?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-1 py-2.5">
      <p className="flex items-center justify-center gap-1 text-[1.02rem] font-semibold text-navy">{icon && <Flame size={15} className="text-amber" aria-hidden />}{value}</p>
      <p className="text-[0.68rem] leading-tight text-muted">{label}</p>
    </div>
  )
}
