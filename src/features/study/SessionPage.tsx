import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { History, Pencil, PauseCircle, Undo2, X } from 'lucide-react'
import { Page, Card } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { smartQueue } from '../../data/mastery'
import { REASON_LABEL, type SmartReason } from '../../domain/smart'
import { getCard, recordReview, sessionQueue, setSuspended, statesMap, undoReview, type TCard, type TCardState, type UndoToken } from '../../data/cards'
import { previews, GRADE_LABEL, type Grade4 } from '../../domain/fsrs'
import { requeue } from '../../domain/session'
import { getSettings } from '../../data/settings'
import { CardBack, CardExtras, CardFront } from './CardView'
import { CardEditor } from './CardEditor'
import { useNames } from '../../data/names'
import { CONF_LABEL, capGrade, quadrant, type Conf } from '../../domain/confidence'
import { ConfidencePicker, QuadBadge } from './Confidence'

/** Uma resposta dada nesta rodada (para rever e desfazer). */
type Done = { card: TCard; grade: Grade4; conf?: Conf; undo: UndoToken; queueBefore: string[]; statsBefore: { done: number; good: number } }

const GRADE_STYLE: Record<Grade4, string> = {
  1: 'bg-bad text-white', 2: 'bg-warn text-white', 3: 'bg-ok text-white', 4: 'bg-navy text-paper',
}

/**
 * Sessão de revisão (RF-05): frente → tentar lembrar → virar → nota. Tempo-limite em minutos.
 * Parâmetros: ?min=5|10|15|20 · ?modo=1min (só vencidos, 60 s) · ?modo=inteligente (fila priorizada, TD-29) · ?item=I-2 · ?cartoes=id1,id2 (testar seção)
 */
export function SessionPage() {
  const names = useNames()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const oneMin = params.get('modo') === '1min'
  const smart = params.get('modo') === 'inteligente'
  const minutes = oneMin ? 1 : Math.min(60, Math.max(1, Number(params.get('min') ?? 10)))
  const cardIds = params.get('cartoes')?.split(',').filter(Boolean)
  const title = params.get('titulo') ?? (oneMin ? 'Revisão de 1 minuto' : smart ? `Revisão inteligente · ${minutes} min` : cardIds ? 'Testar seção' : `Revisão de ${minutes} min`)
  const [reasons, setReasons] = useState<Map<string, SmartReason>>(new Map())

  const [queue, setQueue] = useState<string[] | null>(null)
  const [card, setCard] = useState<TCard | null>(null)
  const [state, setState] = useState<TCardState | undefined>()
  const [phase, setPhase] = useState<'front' | 'back'>('front')
  const [typed, setTyped] = useState('')
  const [showTyped, setShowTyped] = useState(false)
  const [tfChoice, setTfChoice] = useState<string | null>(null)
  const [conf, setConf] = useState<Conf | undefined>()
  const [stats, setStats] = useState({ done: 0, good: 0 })
  const [retention, setRetention] = useState(0.9)
  const [editing, setEditing] = useState(false)
  const [ended, setEnded] = useState(false)
  const [done, setDone] = useState<Done[]>([])
  const [showRound, setShowRound] = useState(false)
  const started = useRef(Date.now())
  const shownAt = useRef(Date.now())
  const sessionId = useRef(`ses-${Date.now().toString(36)}`)

  useEffect(() => {
    void (async () => {
      setRetention((await getSettings()).desiredRetention)
      if (smart) {
        const q = await smartQueue()
        setReasons(new Map(q.map((e) => [e.id, e.reason])))
        setQueue(q.map((e) => e.id))
      } else setQueue(await sessionQueue({ onlyDue: oneMin, itemCode: params.get('item') ?? undefined, cardIds }))
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const load = useCallback(async (q: string[]) => {
    const id = q[0]
    if (!id) return setCard(null)
    const [c, sm] = await Promise.all([getCard(id), statesMap()])
    if (!c || c.deletedAt) return setQueue(q.slice(1))
    setCard(c)
    setState(sm.get(id))
    setPhase('front')
    setTyped('')
    setShowTyped(false)
    setTfChoice(null)
    setConf(undefined)
    shownAt.current = Date.now()
  }, [])
  useEffect(() => {
    if (queue) void load(queue)
  }, [queue, load])

  const timeUp = () => Date.now() - started.current >= minutes * 60_000
  const pv = useMemo(() => (card ? previews(state && !state.deletedAt ? state : undefined, new Date(), retention) : null), [card, state, retention])

  async function rate(g: Grade4) {
    if (!card || !queue) return
    const { next, undo, grade } = await recordReview(card.id, g, Date.now() - shownAt.current, sessionId.current, typed, conf)
    setDone((d) => [...d, { card, grade, conf, undo, queueBefore: queue, statsBefore: stats }])
    setStats((s) => ({ done: s.done + 1, good: s.good + (g > 1 ? 1 : 0) }))
    advance(requeue(queue, card.id, new Date(next.due), new Date()))
  }
  function advance(q: string[]) {
    if (!q.length || (timeUp() && !cardIds)) {
      setEnded(true)
      setQueue(q)
      return
    }
    setQueue(q)
  }

  /** Desfaz a última resposta: o cartão volta à frente da fila, no estado de antes. */
  async function undoLast() {
    const last = done[done.length - 1]
    if (!last) return
    await undoReview(last.undo)
    setDone((d) => d.slice(0, -1))
    setStats(last.statsBefore)
    setShowRound(false)
    setEnded(false)
    setQueue(last.queueBefore)
    void load(last.queueBefore)
  }
  function updateDone(c: TCard) {
    setDone((d) => d.map((x) => (x.card.id === c.id ? { ...x, card: c } : x)))
  }
  function reveal(c: Conf) {
    setConf(c)
    setPhase('back')
  }
  const round = showRound && <RoundSheet done={done} onClose={() => setShowRound(false)} onUndo={undoLast} onChange={updateDone} />

  // atalhos no computador: 1–4 = confiança (vira o cartão) e depois 1–4 = nota
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA' || editing || ended || showRound) return
      if (e.key === 'Backspace' && done.length) { e.preventDefault(); setShowRound(true); return }
      if (phase === 'front' && ['1', '2', '3', '4'].includes(e.key) && (card?.type !== 'tf' || tfChoice)) { e.preventDefault(); reveal(Number(e.key) as Conf) }
      else if (phase === 'back' && ['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key) as Grade4)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const elapsedMin = Math.floor((Date.now() - started.current) / 60000)

  if (queue === null) return <Page title={title} purpose="Preparando os cartões…" />

  if (ended || (!card && queue.length === 0)) {
    const empty = stats.done === 0
    return (
      <Page title={empty ? 'Nada para revisar agora' : 'Sessão concluída'} purpose={empty ? 'Não há cartões vencidos nem novos liberados para hoje.' : 'Bom trabalho: lembrar sem olhar é o que mais fixa.'}>
        {!empty && (
          <Card className="mb-4 grid grid-cols-3 gap-2 text-center">
            <div><p className="text-2xl font-semibold text-navy">{stats.done}</p><p className="text-xs text-muted">respostas</p></div>
            <div><p className="text-2xl font-semibold text-ok">{Math.round((stats.good / stats.done) * 100)}%</p><p className="text-xs text-muted">lembrou</p></div>
            <div><p className="text-2xl font-semibold text-navy">{Math.max(1, elapsedMin)}</p><p className="text-xs text-muted">min</p></div>
          </Card>
        )}
        {!empty && <QuadSummary done={done} />}
        {empty && <p className="mb-4 text-sm text-muted">Valide rascunhos ou crie cartões para ter o que estudar; novos cartões são liberados a cada dia, até o seu limite.</p>}
        {!empty && queue.length > 0 && !cardIds && (
          <button type="button" onClick={() => { started.current = Date.now(); setEnded(false); void load(queue) }} className={`${btnPrimary} mb-2`}>Mais {minutes} min ({queue.length} na fila)</button>
        )}
        {done.length > 0 && (
          <button type="button" onClick={() => setShowRound(true)} className={`${btnSecondary} mb-2`}><History size={18} aria-hidden /> Cartões desta rodada ({done.length})</button>
        )}
        <Link to="/estudar" className={btnSecondary}>Voltar para Estudar</Link>
        {round}
      </Page>
    )
  }
  if (!card) return <Page title={title} purpose="Carregando…" />

  const remaining = Math.max(0, minutes * 60 - Math.floor((Date.now() - started.current) / 1000))

  return (
    <Page title={title} purpose="Tente lembrar a resposta antes de virar o cartão.">
      <div className="mb-3 flex items-center justify-between text-sm text-muted">
        <span>{stats.done} feitos · {queue.length} na fila{!cardIds && ` · ~${Math.ceil(remaining / 60)} min`}</span>
        {done.length > 0 && (
          <button type="button" onClick={() => setShowRound(true)} className="flex h-10 items-center gap-1 rounded-lg px-2 font-medium text-navy"><History size={18} aria-hidden /> Anterior</button>
        )}
        <button type="button" onClick={() => navigate('/estudar')} className="flex h-10 items-center gap-1 rounded-lg px-2 text-muted"><X size={18} aria-hidden /> Encerrar</button>
      </div>

      <Card className="min-h-[220px] p-5">
        <p className="mb-3 text-xs font-medium text-muted">{names.discOf(card.itemCode)} · {card.source.locator}{(!state || state.state === 'new') && reasons.get(card.id) !== 'novo' && <span className="ml-2 rounded bg-amber/15 px-1.5 py-0.5 text-amber">novo</span>}{reasons.get(card.id) && <span className="ml-2 rounded bg-navy/10 px-1.5 py-0.5 text-navy">{REASON_LABEL[reasons.get(card.id)!]}</span>}</p>
        <CardFront card={card} answered={phase !== 'front'} />
        {phase === 'front' && card.type === 'tf' && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {['Verdadeiro', 'Falso'].map((o) => (
              <button key={o} type="button" aria-pressed={tfChoice === o} onClick={() => setTfChoice(o)} className={`${btnSecondary} ${tfChoice === o ? 'ring-2 ring-navy' : ''}`}>{o}</button>
            ))}
          </div>
        )}
        {phase === 'front' && (card.type === 'number' || card.type === 'qa' || card.type === 'cloze' || card.type === 'caso' || card.type === 'image_occlusion') && (
          showTyped ? (
            <input autoFocus className={`${field} mt-4`} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Sua resposta" aria-label="Sua resposta"
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          ) : (
            <button type="button" onClick={() => setShowTyped(true)} className="mt-3 text-sm font-medium text-navy underline">Digitar a resposta (opcional)</button>
          )
        )}
        {phase !== 'front' && (
          <div className="mt-4 border-t border-line pt-4">
            {conf && <p className="mb-2 text-xs text-muted">Sua confiança: <b className="text-ink">{CONF_LABEL[conf]}</b></p>}
            {typed && <p className="mb-2 text-sm text-muted">Você respondeu: <b className="text-ink">{typed}</b></p>}
            {tfChoice && <p className={`mb-2 text-sm font-semibold ${tfChoice[0]!.toLowerCase() === card.back[0]!.toLowerCase() ? 'text-ok' : 'text-bad'}`}>Você marcou {tfChoice}.</p>}
            <CardBack card={card} />
            <CardExtras card={card} />
            {card.summarySectionId && (
              <Link to={`/resumo/${card.summarySectionId.split('#')[0]}?s=${card.summarySectionId.split('#')[1]}`} className="mt-3 inline-block text-sm font-medium text-navy underline">Ver no resumo</Link>
            )}
          </div>
        )}
      </Card>

      {phase === 'front' && (card.type !== 'tf' || tfChoice) && <ConfidencePicker onPick={reveal} />}
      {phase === 'back' && pv && (
        <>
          <p className="mb-2 mt-4 text-center text-sm text-muted">Quão bem você lembrou?</p>
          {conf && conf <= 2 && <p className="mb-2 text-center text-xs text-amber">Como você {conf === 1 ? 'chutou, um acerto conta no máximo como Difícil' : 'estava em dúvida, um acerto conta no máximo como Bom'}: o cartão volta mais cedo.</p>}
          <div className="grid grid-cols-4 gap-2">
            {([1, 2, 3, 4] as Grade4[]).map((g) => (
              <button key={g} type="button" onClick={() => rate(g)} className={`flex min-h-[60px] flex-col items-center justify-center rounded-xl px-1 text-sm font-semibold ${GRADE_STYLE[g]}`}>
                {GRADE_LABEL[g]}<span className="text-[0.72rem] font-normal opacity-90">{pv[capGrade(g, conf)]}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="mt-6 flex justify-center gap-4 text-sm">
        <button type="button" onClick={() => setEditing(true)} className="flex min-h-[44px] items-center gap-1.5 text-muted"><Pencil size={16} aria-hidden /> Editar</button>
        <button type="button" onClick={async () => { await setSuspended(card, true); advance(queue.slice(1)) }} className="flex min-h-[44px] items-center gap-1.5 text-muted"><PauseCircle size={16} aria-hidden /> Suspender</button>
      </div>
      {editing && <CardEditor initial={card} onClose={() => setEditing(false)} onSaved={(c) => setCard(c)} />}
      {round}
    </Page>
  )
}

/** Cartões respondidos nesta rodada, do mais recente para o mais antigo. Só a última resposta pode ser desfeita. */
function RoundSheet({ done, onClose, onUndo, onChange }: { done: Done[]; onClose: () => void; onUndo: () => void; onChange: (c: TCard) => void }) {
  const [open, setOpen] = useState<string | null>(done.length ? `${done.length - 1}` : null)
  const [editing, setEditing] = useState<TCard | null>(null)
  const list = done.map((d, i) => ({ ...d, i })).reverse()
  return (
    <Sheet title="Cartões desta rodada" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Toque num cartão para ver a resposta. A última nota pode ser desfeita: o cartão volta para você responder de novo.</p>
      <ul className="space-y-2">
        {list.map((d) => {
          const isOpen = open === `${d.i}`
          const isLast = d.i === done.length - 1
          return (
            <li key={d.i} className="rounded-xl border border-line bg-card">
              <button type="button" onClick={() => setOpen(isOpen ? null : `${d.i}`)} aria-expanded={isOpen} className="flex w-full items-start gap-2 p-3 text-left">
                <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${GRADE_STYLE[d.grade]}`}>{GRADE_LABEL[d.grade]}</span>
                {d.conf && <span className="mt-0.5 shrink-0"><QuadBadge q={quadrant(d.grade > 1, d.conf)} /></span>}
                <span className="line-clamp-2 text-sm">{d.card.front.replace(/\{\{(.+?)\}\}/g, '___')}</span>
              </button>
              {isOpen && (
                <div className="border-t border-line p-3">
                  <CardFront card={d.card} />
                  <div className="mt-3 border-t border-line pt-3"><CardBack card={d.card} /><CardExtras card={d.card} /></div>
                  <div className="mt-3 flex flex-wrap gap-3 text-sm">
                    {isLast && <button type="button" onClick={onUndo} className="flex min-h-[44px] items-center gap-1.5 font-semibold text-navy"><Undo2 size={16} aria-hidden /> Desfazer nota</button>}
                    <button type="button" onClick={() => setEditing(d.card)} className="flex min-h-[44px] items-center gap-1.5 text-muted"><Pencil size={16} aria-hidden /> Editar</button>
                    <button type="button" onClick={async () => { const c = { ...d.card, suspended: !d.card.suspended }; await setSuspended(d.card, c.suspended); onChange(c) }} className="flex min-h-[44px] items-center gap-1.5 text-muted"><PauseCircle size={16} aria-hidden /> {d.card.suspended ? 'Reativar' : 'Suspender'}</button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {editing && <CardEditor initial={editing} onClose={() => setEditing(null)} onSaved={(c) => { onChange(c); setEditing(null) }} />}
    </Sheet>
  )
}


/** Resumo da rodada pelos quadrantes de confiança (RF-14). */
function QuadSummary({ done }: { done: Done[] }) {
  const withConf = done.filter((d) => d.conf)
  if (!withConf.length) return null
  const q = (k: string) => withConf.filter((d) => quadrant(d.grade > 1, d.conf!) === k).length
  const ill = q('ilusao'), fra = q('fragil')
  return (
    <Card className="mb-4 text-sm">
      <p className="font-medium">Confiança × resultado</p>
      <p className="mt-1 text-muted">{q('dominio')} com domínio · <b className="text-amber">{fra} acertos frágeis</b> · {q('lacuna')} lacunas · <b className="text-bad">{ill} ilusões de domínio</b></p>
      {(ill > 0 || fra > 0) && <p className="mt-1 text-xs text-muted">Ilusões e acertos frágeis voltam primeiro na Revisão inteligente.</p>}
    </Card>
  )
}
