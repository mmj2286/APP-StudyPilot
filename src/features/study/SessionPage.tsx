import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, Lightbulb, Pencil, PauseCircle, X } from 'lucide-react'
import { Page, Card } from '../../ui/Page'
import { btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { getCard, recordReview, sessionQueue, setSuspended, statesMap, type TCard, type TCardState } from '../../data/cards'
import { previews, GRADE_LABEL, type Grade4 } from '../../domain/fsrs'
import { requeue } from '../../domain/session'
import { getSettings } from '../../data/settings'
import { CardBack, CardFront } from './CardView'
import { CardEditor } from './CardEditor'

const GRADE_STYLE: Record<Grade4, string> = {
  1: 'bg-bad text-white', 2: 'bg-warn text-white', 3: 'bg-ok text-white', 4: 'bg-navy text-paper',
}

/**
 * Sessão de revisão (RF-05): frente → tentar lembrar → virar → nota. Tempo-limite em minutos.
 * Parâmetros: ?min=5|10|15|20 · ?modo=1min (só vencidos, 60 s) · ?item=I-2 · ?cartoes=id1,id2 (testar seção)
 */
export function SessionPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const oneMin = params.get('modo') === '1min'
  const minutes = oneMin ? 1 : Math.min(60, Math.max(1, Number(params.get('min') ?? 10)))
  const cardIds = params.get('cartoes')?.split(',').filter(Boolean)
  const title = params.get('titulo') ?? (oneMin ? 'Revisão de 1 minuto' : cardIds ? 'Testar seção' : `Revisão de ${minutes} min`)

  const [queue, setQueue] = useState<string[] | null>(null)
  const [card, setCard] = useState<TCard | null>(null)
  const [state, setState] = useState<TCardState | undefined>()
  const [phase, setPhase] = useState<'front' | 'back' | 'hint'>('front')
  const [typed, setTyped] = useState('')
  const [showTyped, setShowTyped] = useState(false)
  const [tfChoice, setTfChoice] = useState<string | null>(null)
  const [stats, setStats] = useState({ done: 0, good: 0 })
  const [retention, setRetention] = useState(0.9)
  const [editing, setEditing] = useState(false)
  const [ended, setEnded] = useState(false)
  const started = useRef(Date.now())
  const shownAt = useRef(Date.now())
  const sessionId = useRef(`ses-${Date.now().toString(36)}`)

  useEffect(() => {
    void (async () => {
      setRetention((await getSettings()).desiredRetention)
      setQueue(await sessionQueue({ onlyDue: oneMin, itemCode: params.get('item') ?? undefined, cardIds }))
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
    shownAt.current = Date.now()
  }, [])
  useEffect(() => {
    if (queue) void load(queue)
  }, [queue, load])

  const timeUp = () => Date.now() - started.current >= minutes * 60_000
  const pv = useMemo(() => (card ? previews(state && !state.deletedAt ? state : undefined, new Date(), retention) : null), [card, state, retention])

  async function rate(g: Grade4) {
    if (!card || !queue) return
    const next = await recordReview(card.id, g, Date.now() - shownAt.current, sessionId.current, typed)
    setStats((s) => ({ done: s.done + 1, good: s.good + (g >= 3 ? 1 : 0) }))
    if (g === 1 && card.mnemonic && phase !== 'hint') {
      setPhase('hint')
      pendingNext.current = requeue(queue, card.id, new Date(next.due), new Date())
      return
    }
    advance(requeue(queue, card.id, new Date(next.due), new Date()))
  }
  const pendingNext = useRef<string[] | null>(null)
  function advance(q: string[]) {
    if (!q.length || (timeUp() && !cardIds)) {
      setEnded(true)
      setQueue(q)
      return
    }
    setQueue(q)
  }

  // atalhos no computador: espaço vira; 1–4 dá a nota
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA' || editing || ended) return
      if (phase === 'front' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setPhase('back') }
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
        {empty && <p className="mb-4 text-sm text-muted">Valide rascunhos ou crie cartões para ter o que estudar; novos cartões são liberados a cada dia, até o seu limite.</p>}
        {!empty && queue.length > 0 && !cardIds && (
          <button type="button" onClick={() => { started.current = Date.now(); setEnded(false); void load(queue) }} className={`${btnPrimary} mb-2`}>Mais {minutes} min ({queue.length} na fila)</button>
        )}
        <Link to="/estudar" className={btnSecondary}>Voltar para Estudar</Link>
      </Page>
    )
  }
  if (!card) return <Page title={title} purpose="Carregando…" />

  const remaining = Math.max(0, minutes * 60 - Math.floor((Date.now() - started.current) / 1000))

  return (
    <Page title={title} purpose="Tente lembrar a resposta antes de virar o cartão.">
      <div className="mb-3 flex items-center justify-between text-sm text-muted">
        <span>{stats.done} feitos · {queue.length} na fila{!cardIds && ` · ~${Math.ceil(remaining / 60)} min`}</span>
        <button type="button" onClick={() => navigate('/estudar')} className="flex h-10 items-center gap-1 rounded-lg px-2 text-muted"><X size={18} aria-hidden /> Encerrar</button>
      </div>

      <Card className="min-h-[220px] p-5">
        <p className="mb-3 text-xs font-medium text-muted">{card.itemCode} · {card.source.locator}{(!state || state.state === 'new') && <span className="ml-2 rounded bg-amber/15 px-1.5 py-0.5 text-amber">novo</span>}</p>
        <CardFront card={card} />
        {phase === 'front' && card.type === 'tf' && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {['Verdadeiro', 'Falso'].map((o) => (
              <button key={o} type="button" onClick={() => { setTfChoice(o); setPhase('back') }} className={btnSecondary}>{o}</button>
            ))}
          </div>
        )}
        {phase === 'front' && (card.type === 'number' || card.type === 'qa' || card.type === 'cloze') && (
          showTyped ? (
            <input autoFocus className={`${field} mt-4`} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Sua resposta" aria-label="Sua resposta"
              onKeyDown={(e) => e.key === 'Enter' && setPhase('back')} />
          ) : (
            <button type="button" onClick={() => setShowTyped(true)} className="mt-3 text-sm font-medium text-navy underline">Digitar a resposta (opcional)</button>
          )
        )}
        {phase !== 'front' && (
          <div className="mt-4 border-t border-line pt-4">
            {typed && <p className="mb-2 text-sm text-muted">Você respondeu: <b className="text-ink">{typed}</b></p>}
            {tfChoice && <p className={`mb-2 text-sm font-semibold ${tfChoice[0]!.toLowerCase() === card.back[0]!.toLowerCase() ? 'text-ok' : 'text-bad'}`}>Você marcou {tfChoice}.</p>}
            <CardBack card={card} />
            {card.explanation && <p className="mt-2 text-sm text-muted">{card.explanation}</p>}
            {card.summarySectionId && (
              <Link to={`/resumo/${card.summarySectionId.split('#')[0]}?s=${card.summarySectionId.split('#')[1]}`} className="mt-3 inline-block text-sm font-medium text-navy underline">Ver no resumo</Link>
            )}
          </div>
        )}
      </Card>

      {phase === 'front' && card.type !== 'tf' && (
        <button type="button" onClick={() => setPhase('back')} className={`${btnPrimary} mt-4`}><Eye size={18} aria-hidden /> Mostrar resposta</button>
      )}
      {phase === 'back' && pv && (
        <>
          <p className="mb-2 mt-4 text-center text-sm text-muted">Quão bem você lembrou?</p>
          <div className="grid grid-cols-4 gap-2">
            {([1, 2, 3, 4] as Grade4[]).map((g) => (
              <button key={g} type="button" onClick={() => rate(g)} className={`flex min-h-[60px] flex-col items-center justify-center rounded-xl px-1 text-sm font-semibold ${GRADE_STYLE[g]}`}>
                {GRADE_LABEL[g]}<span className="text-[0.72rem] font-normal opacity-90">{pv[g]}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {phase === 'hint' && (
        <Card className="mt-4 border-amber/40 bg-amber/10 p-4">
          <p className="flex items-center gap-2 font-semibold"><Lightbulb size={18} className="text-amber" aria-hidden /> Dica para lembrar</p>
          <p className="mt-1 whitespace-pre-wrap">{card.mnemonic}</p>
          <button type="button" onClick={() => advance(pendingNext.current ?? queue.slice(1))} className={`${btnPrimary} mt-3`}>Continuar</button>
        </Card>
      )}

      <div className="mt-6 flex justify-center gap-4 text-sm">
        <button type="button" onClick={() => setEditing(true)} className="flex min-h-[44px] items-center gap-1.5 text-muted"><Pencil size={16} aria-hidden /> Editar</button>
        <button type="button" onClick={async () => { await setSuspended(card, true); advance(queue.slice(1)) }} className="flex min-h-[44px] items-center gap-1.5 text-muted"><PauseCircle size={16} aria-hidden /> Suspender</button>
      </div>
      {editing && <CardEditor initial={card} onClose={() => setEditing(false)} onSaved={(c) => setCard(c)} />}
    </Page>
  )
}

