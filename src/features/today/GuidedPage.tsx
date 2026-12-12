import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Check, Layers, ListChecks, Pause, Play, Plus, Square, Undo2, Languages } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary } from '../../ui/Sheet'
import { addExtra, blockElapsedSec, completeBlock, endGuided, fmtClock, pauseGuided, resumeGuided, useGuided, type Guided } from '../../lib/guided'
import { BLOCK_INFO, fmtMin, itemsOn } from '../../domain/day'
import { usePlan } from '../plan/usePlan'
import { todayISO } from '../../lib/dates'
import { summariesForItem } from '../../data/summaries'
import { logsSince } from '../../data/cards'
import { setItemStatus } from '../../data/plan'
import { db } from '../../data/db'

/** Sessão guiada do dia: 4 blocos com cronômetro (RF-01, E5). */
export function GuidedPage() {
  const g = useGuided()
  const navigate = useNavigate()
  if (!g) {
    return (
      <Page title="Estudo de hoje" purpose="Nenhuma sessão em andamento.">
        <Link to="/" className={btnPrimary}>Ir para Hoje e iniciar</Link>
      </Page>
    )
  }
  const allDone = g.current >= g.blocks.length
  const doneSec = g.blocks.reduce((a, _b, i) => a + blockElapsedSec(g, i), 0)
  const total = g.blocks.reduce((a, b) => a + b.plannedMin, 0)

  return (
    <Page title="Estudo de hoje" purpose={allDone ? 'Dia concluído. Se sobrar fôlego, faça uma hora extra.' : 'Siga os blocos na ordem; o cronômetro continua se você abrir o resumo ou os cartões.'}>
      <div className="mb-4">
        <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-ok" style={{ width: `${Math.min(100, (doneSec / 60 / total) * 100)}%` }} /></div>
        <p className="mt-1 text-xs text-muted">{fmtMin(doneSec / 60)} de {fmtMin(total)}</p>
      </div>

      {!allDone && <CurrentBlock g={g} />}

      {allDone && (
        <Card className="mb-4 text-center">
          <p className="text-3xl">🎉</p>
          <p className="mt-1 font-semibold">Você estudou {fmtMin(doneSec / 60)} hoje.</p>
          <button type="button" onClick={() => addExtra(30)} className={`${btnSecondary} mt-4`}><Plus size={18} aria-hidden /> Hora extra (30 min)</button>
          <button type="button" onClick={async () => { await endGuided(); navigate('/') }} className={`${btnPrimary} mt-2`}>Encerrar o dia</button>
        </Card>
      )}

      <ol className="space-y-2">
        {g.blocks.map((b, i) => {
          const info = BLOCK_INFO[b.key]
          const sec = blockElapsedSec(g, i)
          const cur = i === g.current
          return (
            <li key={i}>
              <Card className={`flex items-center gap-3 p-3.5 ${cur ? 'border-navy ring-2 ring-navy/15' : ''}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${b.done ? 'bg-ok text-white' : cur ? 'bg-navy text-paper' : 'bg-navy-soft text-navy'}`}>
                  {b.done ? <Check size={15} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1"><span className="block font-medium">{info.name}</span><span className="block text-xs text-muted">{b.plannedMin} min previstos</span></span>
                <span className="shrink-0 text-sm tabular-nums text-muted">{sec ? fmtClock(sec) : '—'}</span>
              </Card>
            </li>
          )
        })}
      </ol>
      {!allDone && (
        <button type="button" onClick={async () => { await endGuided(); navigate('/') }} className="mt-5 flex min-h-[44px] w-full items-center justify-center gap-2 text-sm font-medium text-muted">
          <Square size={16} aria-hidden /> Encerrar por hoje (grava o tempo feito)
        </button>
      )}
    </Page>
  )
}

function CurrentBlock({ g }: { g: Guided }) {
  const b = g.blocks[g.current]!
  const info = BLOCK_INFO[b.key]
  const sec = blockElapsedSec(g, g.current)
  const over = sec >= b.plannedMin * 60
  return (
    <Card className="mb-4 bg-navy text-paper">
      <p className="text-sm opacity-80">Bloco {g.current + 1} de {g.blocks.length}</p>
      <p className="text-xl font-semibold">{info.name}</p>
      <p className="mt-1 text-sm opacity-85">{info.why}</p>
      <p className={`mt-4 text-center text-5xl font-semibold tabular-nums ${over ? 'text-amber' : ''}`}>{fmtClock(sec)}</p>
      <p className="text-center text-xs opacity-80">{over ? 'Tempo do bloco cumprido — conclua quando terminar a parte atual.' : `de ${b.plannedMin} min`}{!g.runningSince && ' · pausado'}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {g.runningSince ? (
          <button type="button" onClick={pauseGuided} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-paper/15 font-semibold"><Pause size={18} aria-hidden /> Pausar</button>
        ) : (
          <button type="button" onClick={resumeGuided} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-paper/15 font-semibold"><Play size={18} aria-hidden /> Retomar</button>
        )}
        <button type="button" onClick={() => completeBlock()} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-paper font-semibold text-navy"><Check size={18} aria-hidden /> Concluir bloco</button>
      </div>
      <div className="mt-4 rounded-2xl bg-paper p-3 text-ink"><BlockActions g={g} /></div>
    </Card>
  )
}

const action = 'flex min-h-[48px] w-full items-center gap-2 rounded-xl px-3 text-left text-[0.95rem] font-semibold'

/** O que fazer em cada bloco (abre a tela certa; o cronômetro continua). */
function BlockActions({ g }: { g: Guided }) {
  const b = g.blocks[g.current]!
  const { schedule, items } = usePlan()
  const today = todayISO()
  const todays = schedule ? itemsOn(schedule, today) : []
  const pending = schedule?.entries.find((e) => e.item.status !== 'concluido')
  const first = todays[0] ?? (pending ? { itemId: pending.item.id, itemCode: pending.item.itemCode, title: pending.item.title, minutes: 0 } : undefined)
  const sums = useLiveQuery(async () => (first?.itemCode ? summariesForItem(first.itemCode) : []), [first?.itemCode]) ?? []
  const errors = useLiveQuery(async () => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return [...new Set((await logsSince(d.toISOString())).filter((l) => l.rating === 1).map((l) => l.cardId))]
  }, []) ?? []
  const smcp = useLiveQuery(async () => (await db.summaries.toArray()).find((s) => /SMCP/i.test(String(s.title)) && !s.deletedAt)?.id as string | undefined, [])
  const planItem = items?.find((i) => i.id === first?.itemId)

  if (b.key === 'revisao') {
    return <Link to={`/estudar/sessao?modo=inteligente&min=${b.plannedMin}&titulo=${encodeURIComponent('Revisão do dia')}`} className={`${action} bg-navy text-paper`}><Layers size={18} aria-hidden /> Revisão inteligente</Link>
  }
  if (b.key === 'conteudo') {
    if (!first) return <p className="text-sm text-muted">Sem item no plano para hoje. Use o tempo para validar rascunhos ou adiantar o próximo item.</p>
    return (
      <div className="space-y-2">
        <p className="text-sm"><span className="text-muted">Item de hoje:</span> <b>{first.itemCode}</b> {first.title}{first.minutes ? ` · ${fmtMin(first.minutes)} previstos` : ''}</p>
        {todays.slice(1).map((t) => <p key={t.itemId} className="text-sm text-muted">e {t.itemCode} {t.title} · {fmtMin(t.minutes)}</p>)}
        {sums.map((s) => <Link key={s.id} to={`/resumo/${s.id}`} className={`${action} bg-navy text-paper`}><BookOpen size={18} aria-hidden /> <span className="truncate">Ler: {s.title}</span></Link>)}
        {planItem && planItem.status !== 'concluido' && (
          <button type="button" onClick={() => setItemStatus(planItem, 'concluido', planItem.itemCode ?? 'Item')} className={`${action} border border-line`}><Check size={18} aria-hidden /> Terminei o item {planItem.itemCode}</button>
        )}
      </div>
    )
  }
  if (b.key === 'pratica') {
    return (
      <div className="space-y-2">
        <Link to={`/estudar/sessao?min=${b.plannedMin}&titulo=${encodeURIComponent('Prática do dia')}`} className={`${action} bg-navy text-paper`}><Layers size={18} aria-hidden /> Cartões intercalados</Link>
        {first?.itemCode && <Link to={`/estudar/validar?item=${first.itemCode}`} className={`${action} border border-line`}><ListChecks size={18} aria-hidden /> Validar rascunhos de {first.itemCode}</Link>}
        <p className="text-xs text-muted">Questões das provas entram aqui na V2.</p>
      </div>
    )
  }
  if (b.key === 'fechamento') {
    return (
      <div className="space-y-2">
        <Link to={errors.length ? `/estudar/sessao?cartoes=${errors.join(',')}&titulo=${encodeURIComponent('Erros de hoje')}` : '#'} aria-disabled={!errors.length}
          className={`${action} ${errors.length ? 'bg-navy text-paper' : 'pointer-events-none bg-line text-muted'}`}><Undo2 size={18} aria-hidden /> Refazer erros de hoje ({errors.length})</Link>
        {smcp && <Link to={`/resumo/${smcp}`} className={`${action} border border-line`}><Languages size={18} aria-hidden /> Inglês / SMCP</Link>}
        <p className="text-xs text-muted">Sugestão: SMCP às terças e quintas; nos outros dias, os erros.</p>
      </div>
    )
  }
  const next = schedule?.entries.find((e) => e.item.status !== 'concluido' && e.item.itemCode !== first?.itemCode)
  return (
    <div className="space-y-2">
      {next?.item.itemCode && <Link to={`/estudar/validar?item=${next.item.itemCode}`} className={`${action} bg-navy text-paper`}><ListChecks size={18} aria-hidden /> Adiantar: rascunhos de {next.item.itemCode}</Link>}
      <Link to="/estudar/sessao?min=15" className={`${action} border border-line`}><Layers size={18} aria-hidden /> Mais 15 min de cartões</Link>
    </div>
  )
}
