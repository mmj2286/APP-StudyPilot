import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Layers, TrendingDown, TrendingUp, Minus } from 'lucide-react'
import { Card } from '../../ui/Page'
import { fmtDate } from '../../lib/dates'
import { fmtH } from '../library/LibraryPage'
import { summariesForItem } from '../../data/summaries'
import { CARDS_DONE, type ItemProg, type Pace } from '../../domain/planProgress'
import type { Schedule } from '../../domain/planSchedule'
import type { PlanProg } from '../../data/planProgress'

const MAX = 50

export function StageChip({ p }: { p?: ItemProg }) {
  if (!p) return null
  const tone = p.stage === 'concluido' ? 'bg-ok/15 text-ok' : p.stage === 'nao_iniciado' ? 'bg-line text-muted' : 'bg-amber/15 text-amber'
  return <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold ${tone}`}>{p.stage === 'concluido' ? '✓ concluído' : p.stage === 'nao_iniciado' ? 'não iniciado' : `${Math.round(p.pct * 100)}%`}</span>
}

/** Situação do plano (adiantado/em dia/atrasado) e o item atual com o próximo passo (RF-22). */
export function PaceCard({ pace, schedule, prog, planStart, compact }: { pace: Pace; schedule: Schedule; prog: PlanProg; planStart: string; compact?: boolean }) {
  const cur = schedule.entries.find((e) => prog.get(e.item.id)?.stage !== 'concluido')
  const cp = cur ? prog.get(cur.item.id) : undefined
  const sums = useLiveQuery(() => (cur?.item.itemCode ? summariesForItem(cur.item.itemCode) : Promise.resolve([])), [cur?.item.itemCode]) ?? []
  const Icon = pace.kind === 'adiantado' ? TrendingUp : pace.kind === 'atrasado' ? TrendingDown : Minus
  const tone = pace.kind === 'adiantado' ? 'text-ok' : pace.kind === 'atrasado' ? 'text-bad' : 'text-navy'
  const d = Math.abs(pace.deltaDays)
  const headline = !pace.started
    ? (pace.doneMin > 0 ? `Adiantado ${d} dia${d === 1 ? '' : 's'}` : 'Plano ainda não começou')
    : pace.kind === 'em_dia' ? 'Em dia com o plano' : `${pace.kind === 'adiantado' ? 'Adiantado' : 'Atrasado'} ${d} dia${d === 1 ? '' : 's'}`
  return (
    <Card className="mb-4 p-4">
      <p className={`flex items-center gap-2 text-lg font-semibold ${tone}`}><Icon size={20} aria-hidden /> {headline}</p>
      <p className="mt-0.5 text-sm text-muted">
        {!pace.started
          ? `O plano começa em ${fmtDate(planStart, true)}. ${pace.doneMin > 0 ? `Você já adiantou ${fmtH(pace.doneMin)} de conteúdo.` : 'O que fizer antes disso conta como adiantamento.'}`
          : `Previsto até ontem: ${fmtH(pace.expectedMin)} · feito: ${fmtH(pace.doneMin)}.`}
        {' '}{pace.doneItems} de {pace.totalItems} itens concluídos.
      </p>
      {cur && cp && (
        <div className="mt-3 rounded-xl border border-line bg-paper p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm"><span className="text-muted">Item atual:</span> <b>{cur.item.title}</b></p>
            <StageChip p={cp} />
          </div>
          <div className="mt-2 grid gap-1.5 text-xs">
            {cp.sections > 0 && <Row label="1. Ler o resumo" done={cp.read} total={cp.sections} frac={cp.readFrac} unit="seções" />}
            {cp.cards > 0 && <Row label={`2. Responder os cartões (meta ${Math.round(CARDS_DONE * 100)}%)`} done={cp.seen} total={cp.cards} frac={Math.min(1, cp.cardFrac / CARDS_DONE)} unit="cartões" />}
          </div>
          {!compact && <p className="mt-2 text-xs text-muted">Previsto no plano: {fmtDate(cur.start)} a {fmtDate(cur.end)} ({fmtH(cur.minutes)}).</p>}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {cp.readFrac < 1 && sums[0] && <Link to={`/resumo/${sums[0].id}`} className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-navy px-3 text-sm font-semibold text-paper"><BookOpen size={17} aria-hidden /> Continuar a leitura</Link>}
            {cp.unseen.length > 0 && <Link to={`/estudar/sessao?cartoes=${cp.unseen.slice(0, MAX).join(',')}&titulo=${encodeURIComponent(`Cartões — ${cur.item.title ?? ''}`)}`}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold ${cp.readFrac >= 1 ? 'bg-navy text-paper' : 'border border-line bg-card text-navy'}`}><Layers size={17} aria-hidden /> Fazer os cartões ({Math.min(MAX, cp.unseen.length)} de {cp.unseen.length})</Link>}
          </div>
        </div>
      )}
      {!compact && <p className="mt-3 text-xs text-muted">Como o progresso conta: um item fica concluído sozinho quando você lê todas as seções do resumo e responde pelo menos {Math.round(CARDS_DONE * 100)}% dos cartões dele (na sequência das seções). O adiantamento compara o que você já fez com o que o plano previa até hoje.</p>}
    </Card>
  )
}

function Row({ label, done, total, frac, unit }: { label: string; done: number; total: number; frac: number; unit: string }) {
  return (
    <div>
      <div className="flex justify-between"><span>{label}</span><span className="tabular-nums text-muted">{done}/{total} {unit}</span></div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-line"><div className={`h-full ${frac >= 1 ? 'bg-ok' : 'bg-navy'}`} style={{ width: `${Math.min(1, frac) * 100}%` }} /></div>
    </div>
  )
}
