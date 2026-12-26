import { useLiveQuery } from 'dexie-react-hooks'
import { Card, Page } from '../../ui/Page'
import { listSessions } from '../../data/sessions'
import { listCards, logsSince } from '../../data/cards'
import { readCounts } from '../../data/summaries'
import { addDays, todayISO, fmtDate } from '../../lib/dates'
import { fmtMin, totals } from '../../domain/day'
import { usePlan } from '../plan/usePlan'
import { Link } from 'react-router-dom'

/** Progresso básico do MVP (RF-11): horas, sequência, cartões e retenção real. */
export function ProgressPage() {
  const today = todayISO()
  const { schedule } = usePlan()
  const data = useLiveQuery(async () => {
    const since30 = new Date(Date.now() - 30 * 86400_000).toISOString()
    const [sessions, logs, cards, reads] = await Promise.all([listSessions(), logsSince(since30), listCards(), readCounts()])
    return { sessions, logs, cards, sectionsRead: [...reads.values()].reduce((a, b) => a + b, 0) }
  }, [])
  if (!data) return <Page title="Progresso" purpose="Carregando…" />
  const t = totals(data.sessions, today)
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
  const max = Math.max(60, ...days.map((d) => t.byDay.get(d) ?? 0))
  const mature = data.logs.filter((l) => l.stateBefore === 'review')
  const retention = mature.length ? Math.round((mature.filter((l) => l.rating >= 3).length / mature.length) * 100) : null
  const week7 = data.logs.filter((l) => l.reviewedAt >= new Date(Date.now() - 7 * 86400_000).toISOString()).length
  const entries = schedule?.entries ?? []
  const doneItems = entries.filter((e) => e.item.status === 'concluido')
  const doneMin = doneItems.reduce((a, e) => a + e.minutes, 0)

  return (
    <Page title="Progresso" purpose="Quanto você estudou e quanto está lembrando — sem metas infladas.">
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Box value={fmtMin(t.today)} label="hoje" />
        <Box value={fmtMin(t.week)} label="nesta semana (meta 21 h)" />
        <Box value={fmtMin(t.month)} label="neste mês" />
        <Box value={`${t.streak}`} label="dias seguidos" />
      </div>

      <Card className="mb-4">
        <p className="mb-3 font-medium">Últimos 14 dias</p>
        <div className="flex h-36 items-end gap-1" role="img" aria-label="Minutos estudados por dia nos últimos 14 dias">
          {days.map((d) => {
            const m = t.byDay.get(d) ?? 0
            return (
              <div key={d} className="flex flex-1 flex-col items-center gap-1">
                <div className={`w-full rounded-t ${d === today ? 'bg-navy' : 'bg-navy/45'}`} style={{ height: `${(m / max) * 100}%`, minHeight: m ? 3 : 0 }} title={`${fmtDate(d)}: ${fmtMin(m)}`} />
                <span className="text-[0.6rem] text-muted">{d.slice(8)}</span>
              </div>
            )
          })}
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Box value={String(week7)} label="respostas em cartões (7 dias)" />
        <Box value={retention === null ? '—' : `${retention}%`} label="retenção real (revisões, 30 dias)" />
        <Box value={String(data.cards.filter((c) => c.validation === 'validado').length)} label="cartões aprovados" />
        <Box value={String(data.sectionsRead)} label="seções de resumo lidas" />
      </div>

      <Link to="/progresso/dominio" className="mb-4 flex min-h-[56px] items-center justify-between rounded-2xl border border-line bg-card px-4 font-medium text-navy">Domínio por item · memorizar, resolver, relacionar <span aria-hidden>›</span></Link>
      <Link to="/progresso/leitura" className="mb-4 flex min-h-[56px] items-center justify-between rounded-2xl border border-line bg-card px-4 font-medium text-navy">Leitura e testes por bloco · matéria e bibliografia <span aria-hidden>›</span></Link>
      <Link to="/progresso/confianca" className="mb-4 flex min-h-[56px] items-center justify-between rounded-2xl border border-line bg-card px-4 font-medium text-navy">Confiança × resultado <span aria-hidden>›</span></Link>
      <Link to="/progresso/mapa" className="mb-4 flex min-h-[56px] items-center justify-between rounded-2xl border border-line bg-card px-4 font-medium text-navy">Mapa de conhecimento · base, lacunas e relações <span aria-hidden>›</span></Link>
      <Card>
        <p className="font-medium">Plano</p>
        <p className="mt-1 text-sm text-muted">{doneItems.length} de {entries.length} itens concluídos · {fmtMin(doneMin)} de {fmtMin(schedule?.totalMin ?? 0)} de conteúdo</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-ok" style={{ width: `${schedule?.totalMin ? (doneMin / schedule.totalMin) * 100 : 0}%` }} /></div>
        <Link to="/plano" className="mt-3 inline-block text-sm font-medium text-navy underline">Abrir o plano</Link>
      </Card>
      <p className="mt-4 text-xs text-muted">Retenção real = acertos (Bom/Fácil) nas revisões de cartões já aprendidos. Perto de 90% está ótimo; muito abaixo, reduza cartões novos.</p>
    </Page>
  )
}

function Box({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-3 py-3">
      <p className="text-xl font-semibold text-navy">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}
