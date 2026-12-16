import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bookmark, ChevronLeft, ChevronRight, Grid3x3, Send } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary } from '../../ui/Sheet'
import { answer, discardSimulation, finish, getSimulation, listSimulations, setConfidence, toggleMark, type TSimulation } from '../../data/exam'
import { calibrate, quadrant, QUADRANTS } from '../../domain/confidence'
import { ConfidencePicker, QuadBadge } from '../study/Confidence'
import { CUT, SCALE, fmtPts, grade, type TExamItem } from '../../domain/exam'
import { QuestionView } from './QuestionView'
import { listBibItems } from '../../data/library'
import { useNames } from '../../data/names'

const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(ss).padStart(2, '0')}`
}

/** Um simulado: em andamento (cronômetro, grade, marcar) ou corrigido (nota, por matéria/item, revisão). */
export function ExamPage() {
  const { id = '' } = useParams()
  const sim = useLiveQuery(() => getSimulation(id), [id])
  if (sim === undefined) return <Page title="Simulado" purpose="Carregando…" />
  if (!sim) return <Page title="Simulado não encontrado" purpose="Ele pode ter sido descartado."><Link to="/simulados" className="text-navy underline">Voltar</Link></Page>
  return sim.finishedAt ? <Result sim={sim} /> : <Run sim={sim} />
}

function Run({ sim }: { sim: TSimulation }) {
  const names = useNames()
  const navigate = useNavigate()
  const [i, setI] = useState(() => Math.max(0, sim.answers.findIndex((a) => a < 0)))
  const [now, setNow] = useState(Date.now())
  const [grid, setGrid] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const left = Date.parse(sim.deadline) - now
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  useEffect(() => { if (left <= 0) void finish(sim.id) }, [left, sim.id])
  // computador: letras a–e respondem, setas navegam
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (grid || confirm || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return
      const idx = 'abcde'.indexOf(e.key.toLowerCase())
      if (idx >= 0 && e.key.length === 1) void answer(sim.id, i, idx)
      else if (e.key === 'ArrowRight' && i < sim.items.length - 1) setI(i + 1)
      else if (e.key === 'ArrowLeft' && i > 0) setI(i - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [grid, confirm, i, sim.id, sim.items.length])
  const it = sim.items[i] as TExamItem
  const blank = sim.answers.filter((a) => a < 0).length
  const marks = sim.marked.filter(Boolean).length

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col px-5 pb-8 pt-1 md:px-8 lg:h-[calc(100dvh-4.5rem)] lg:pb-4">
      <header className="mb-3 flex flex-wrap lg:mb-2 items-center gap-x-4 gap-y-1">
        <h1 className="text-[1.4rem] font-semibold tracking-tight text-ink lg:text-[1.25rem]">Questão {i + 1} de {sim.items.length}</h1>
        <span className="text-sm text-muted">{names.discOf(it.itemCode)} · {it.points === 1 ? '1,0 ponto' : `${fmtPts(it.points)} pontos`}</span>
        <span className="ml-auto flex items-center gap-3 text-sm">
          <span className={`font-semibold tabular-nums ${left < 10 * 60_000 ? 'text-bad' : 'text-navy'}`} aria-label="Tempo restante">⏱ {fmtClock(left)}</span>
          <span className="hidden text-muted sm:inline">{sim.items.length - blank} respondidas{marks ? ` · ${marks} marcadas` : ''}</span>
          <button type="button" onClick={() => setGrid(true)} className="flex h-10 items-center gap-1 rounded-lg px-2 font-medium text-navy"><Grid3x3 size={18} aria-hidden /> Grade</button>
        </span>
      </header>
      <div className="mb-3 rounded-2xl border border-line bg-card p-5 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:px-6 lg:py-4 [&>div]:lg:min-h-0 [&>div]:lg:flex-1">
        <QuestionView q={it} chosen={sim.answers[i] ?? -1} onChoose={(c) => void answer(sim.id, i, c)} split biblio={names.item(it.itemCode)} />
      </div>
      {(sim.answers[i] ?? -1) >= 0 && <div className="mb-3"><ConfidencePicker compact label="Confiança (opcional)" selected={sim.confidence?.[i] || undefined} onPick={(c) => void setConfidence(sim.id, i, c)} /></div>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void toggleMark(sim.id, i)} aria-pressed={sim.marked[i]}
          className={`flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-semibold ${sim.marked[i] ? 'bg-amber/15 text-amber' : 'text-muted'}`}>
          <Bookmark size={18} aria-hidden /> {sim.marked[i] ? 'Marcada para revisar' : 'Marcar para revisar'}
        </button>
        <button type="button" onClick={() => setConfirm(true)} className="min-h-[44px] px-2 text-sm font-medium text-navy underline">Entregar prova</button>
        <div className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:w-auto sm:min-w-[22rem]">
          <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className={btnSecondary}><ChevronLeft size={18} aria-hidden /> Anterior</button>
          {i < sim.items.length - 1
            ? <button type="button" onClick={() => setI(i + 1)} className={btnPrimary}>Próxima <ChevronRight size={18} aria-hidden /></button>
            : <button type="button" onClick={() => setConfirm(true)} className={btnPrimary}><Send size={18} aria-hidden /> Entregar</button>}
        </div>
      </div>

      {grid && (
        <Sheet title="Grade de respostas" onClose={() => setGrid(false)}>
          <div className="grid grid-cols-6 gap-2">
            {sim.items.map((_, k) => (
              <button key={k} type="button" onClick={() => { setI(k); setGrid(false) }} aria-label={`Questão ${k + 1}`}
                className={`relative h-11 rounded-lg text-sm font-semibold ${k === i ? 'ring-2 ring-navy' : ''} ${sim.answers[k]! >= 0 ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>
                {k + 1}{sim.marked[k] && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber" aria-hidden />}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Azul = respondida · ponto laranja = marcada para revisar.</p>
        </Sheet>
      )}
      {confirm && (
        <Sheet title="Entregar a prova?" onClose={() => setConfirm(false)}>
          <p className="mb-4 text-sm">{blank ? `${blank} ${blank === 1 ? 'questão está' : 'questões estão'} em branco` : 'Todas respondidas'}{marks ? ` e ${marks} marcada(s) para revisar` : ''}. Depois de entregar não dá para mudar as respostas.</p>
          <button type="button" onClick={() => void finish(sim.id)} className={`${btnPrimary} mb-2`}><Send size={18} aria-hidden /> Entregar agora</button>
          <button type="button" onClick={() => setConfirm(false)} className={`${btnSecondary} mb-2`}>Continuar respondendo</button>
          <button type="button" onClick={async () => { await discardSimulation(sim.id); navigate('/simulados') }} className="w-full text-center text-sm text-bad underline">Descartar este simulado</button>
        </Sheet>
      )}
    </section>
  )
}

function Result({ sim }: { sim: TSimulation }) {
  const names = useNames()
  const g = useMemo(() => grade(sim.items as TExamItem[], sim.answers), [sim])
  const extra = useLiveQuery(async () => ({ titles: new Map((await listBibItems()).map((b) => [b.itemCode, b.title])), prev: (await listSimulations()).filter((s) => s.finishedAt && s.id !== sim.id && s.startedAt < sim.startedAt) }), [sim.id])
  const [filter, setFilter] = useState<'erradas' | 'marcadas' | 'todas'>('erradas')
  const s = sim.score!
  const prev = extra?.prev[0]
  const weak = [...g.byItem].filter((b) => b.correct < b.n).sort((a, b) => a.correct / a.n - b.correct / b.n).slice(0, 6)
  const quadOf = (k: number) => { const c = sim.confidence?.[k] ?? 0; return c > 0 && sim.answers[k]! >= 0 ? quadrant(sim.answers[k] === (sim.items[k] as TExamItem).answer, c) : undefined }
  const cal = calibrate(sim.items.map((it, k) => ({ cardId: String(k), reviewedAt: '', rating: sim.answers[k] === (it as TExamItem).answer ? 3 : 1, confidence: sim.answers[k]! >= 0 ? (sim.confidence?.[k] || undefined) : undefined })))
  const shown = sim.items.map((it, k) => ({ it: it as TExamItem, k })).filter(({ it, k }) => filter === 'todas' || (filter === 'marcadas' ? sim.marked[k] : sim.answers[k] !== it.answer))

  return (
    <Page wide title="Resultado do simulado" purpose={`${s.correct} de ${sim.items.length} acertos em ${Math.round(s.durationSec / 60)} min.`}>
      <Card className="mb-4 text-center">
        <p className={`text-5xl font-semibold ${s.grade70 >= CUT ? 'text-ok' : 'text-bad'}`}>{fmtPts(s.grade70)}<span className="text-xl text-muted"> / {SCALE}</span></p>
        <p className="mt-1 text-sm">{s.grade70 >= CUT ? `Acima da linha de eliminação (${CUT} pontos).` : `Abaixo da linha de eliminação (${CUT} pontos).`}</p>
        <p className="mt-1 text-xs text-muted">{fmtPts(s.earned)} de {fmtPts(s.max)} pontos das questões · {s.answered} respondidas{prev ? ` · anterior: ${fmtPts(prev.score!.grade70)}` : ''}</p>
      </Card>

      {cal.n > 0 && (
        <Card className="mb-4 text-sm">
          <p className="font-medium">Confiança × resultado <span className="font-normal text-muted">({cal.n} questões com confiança)</span></p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {QUADRANTS.map((k) => <div key={k} className="flex items-center justify-between gap-2"><QuadBadge q={k} /><b>{cal.quadrants[k]}</b></div>)}
          </div>
          {cal.quadrants.ilusao > 0 && <p className="mt-2 text-xs text-muted">As ilusões de domínio vão para o caderno de erros como "errou com certeza" e voltam primeiro na revisão.</p>}
        </Card>
      )}
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Por matéria</h2>
      <Card className="mb-4 p-0">
        <ul className="divide-y divide-line">
          {g.byDiscipline.map((b) => (
            <li key={b.key} className="px-4 py-2.5">
              <div className="flex justify-between text-sm"><b>{names.disc(b.key)}</b><span>{b.correct}/{b.n} · {Math.round((b.correct / b.n) * 100)}%</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-line"><div className={`h-full ${b.correct / b.n >= 0.5 ? 'bg-ok' : 'bg-bad'}`} style={{ width: `${(b.correct / b.n) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      </Card>
      {weak.length > 0 && (
        <>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Itens para reforçar</h2>
          <Card className="mb-4 p-0">
            <ul className="divide-y divide-line">
              {weak.map((b) => (
                <li key={b.key}><Link to={`/estudar/cartoes?item=${encodeURIComponent(b.key)}`} className="flex min-h-[48px] items-center gap-2 px-4 py-2 text-sm">
                  <span className="flex-1"><b>{names.discOf(b.key)}</b> · {names.item(b.key)}</span><span className="text-bad">{b.correct}/{b.n}</span><ChevronRight size={16} className="text-muted" aria-hidden /></Link></li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Revisar questões</h2>
      <div className="mb-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Quais questões">
        {(['erradas', 'marcadas', 'todas'] as const).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={filter === f} onClick={() => setFilter(f)}
            className={`min-h-[44px] rounded-xl text-sm font-semibold capitalize ${filter === f ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{f}</button>
        ))}
      </div>
      <ul className="grid gap-3">
        {shown.map(({ it, k }) => (
          <li key={k}><Card>
            <p className="mb-2 text-xs font-semibold text-muted">Questão {k + 1} · {names.full(it.itemCode)} · {sim.answers[k]! < 0 ? 'em branco' : sim.answers[k] === it.answer ? 'acertou' : 'errou'} {quadOf(k) && <QuadBadge q={quadOf(k)!} />}</p>
            <QuestionView q={it} chosen={sim.answers[k] ?? -1} reveal split biblio={names.item(it.itemCode)} />
          </Card></li>
        ))}
        {!shown.length && <li className="text-center text-sm text-muted">Nenhuma questão aqui.</li>}
      </ul>
      <Link to="/simulados" className={`${btnSecondary} mt-4`}>Voltar para Simulados</Link>
    </Page>
  )
}
