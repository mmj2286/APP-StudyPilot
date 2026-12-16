import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, NotebookPen, Repeat2, Undo2 } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { field } from '../../ui/Sheet'
import { listCards, type TCard } from '../../data/cards'
import { errorBook, errorNotes, saveErrorNote } from '../../data/errors'
import { openSince, RESOLVE_DAYS, type ErrorEntry } from '../../domain/errors'
import { addDays, fmtDate, todayISO } from '../../lib/dates'
import { CardBack, CardExtras, CardFront } from './CardView'
import { allProvisions, listNorms } from '../../data/legis'
import { drillFromLogId, LEG_PREFIX, type TProvision } from '../../domain/legis'
import { listQuestions } from '../../data/exam'
import { LETTERS } from '../../domain/exam'
import { useNames } from '../../data/names'

const Q_PREFIX = 'q:'
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

/** Erro de treino de legislação mostrado como cartão (pergunta reconstruída do texto vigente). */
function drillCards(ids: string[], ps: TProvision[], normInfo: Map<string, { title: string; itemCode: string }>): TCard[] {
  const byNorm = new Map<string, TProvision[]>()
  for (const p of ps) byNorm.set(p.normId, [...(byNorm.get(p.normId) ?? []), p])
  const out: TCard[] = []
  for (const id of ids) {
    const normId = id.slice(LEG_PREFIX.length).split(':')[0]!
    const d = drillFromLogId(id, byNorm.get(normId) ?? [], () => 0.5)
    const n = normInfo.get(normId)
    if (!d || !n) continue
    const front = d.kind === 'numeros' ? `Complete o número (${d.where}):\n${d.before}____${d.after}` : `Qual artigo trata disso? (${n.title})\n${d.text}`
    const back = d.kind === 'numeros' ? `${d.slot.answer} — ${d.where}, ${n.title}` : `${d.answer} — ${n.title}`
    out.push({ id, type: 'qa', front, back, itemCode: n.itemCode, source: { itemCode: n.itemCode, locator: n.title }, origin: 'gerado', validation: 'validado', tags: ['legislacao', 'treino'], suspended: false, createdAt: '', updatedAt: '' } as TCard)
  }
  return out
}

type Tab = 'aberto' | 'certeza' | 'recorrente' | 'resolvido'
const TABS: [Tab, string][] = [['aberto', 'Abertos'], ['certeza', 'Errou com certeza'], ['recorrente', 'Recorrentes'], ['resolvido', 'Resolvidos']]
const inTab = (e: { recurrent: boolean; sure: boolean; status: string }, t: Tab) => (t === 'recorrente' ? e.recurrent : t === 'certeza' ? e.sure && e.status === 'aberto' : e.status === t)
const MAX = 40

/** Caderno de erros (RF-09): tudo o que você errou, com sua resposta, a correta e uma nota; refazer hoje/semana. */
export function ErrorsPage() {
  const data = useLiveQuery(async () => {
    const [book, cards, notes] = await Promise.all([errorBook(), listCards(), errorNotes()])
    const legIds = book.filter((e) => e.cardId.startsWith(LEG_PREFIX)).map((e) => e.cardId)
    let leg: TCard[] = []
    if (legIds.length) {
      const [ps, norms] = await Promise.all([allProvisions(), listNorms()])
      leg = drillCards(legIds, ps, new Map(norms.map((n) => [n.id, { title: n.title, itemCode: n.itemCode }])))
    }
    const qIds = new Set(book.filter((e) => e.cardId.startsWith(Q_PREFIX)).map((e) => e.cardId.slice(2)))
    const qs: TCard[] = qIds.size ? (await listQuestions()).filter((q) => qIds.has(q.id) && q.validation !== 'rejeitado').map((q) => ({
      id: Q_PREFIX + q.id, type: 'qa', itemCode: q.itemCode, source: { itemCode: q.itemCode, locator: q.source.locator }, origin: 'gerado', validation: 'validado', tags: ['questao'], suspended: false, createdAt: '', updatedAt: '',
      front: [q.stem, ...(q.statements ?? []).map((s, i) => `${ROMAN[i]}) ${s}`), ...q.options.map((o, i) => `(${LETTERS[i]}) ${o}`)].join('\n'),
      back: `(${LETTERS[q.answer]}) ${q.options[q.answer]}${q.explanation ? `\n${q.explanation}` : ''}`,
    } as TCard)) : []
    return { book, cards: new Map([...cards, ...leg, ...qs].map((c) => [c.id, c])), notes }
  }, [])
  const [tab, setTab] = useState<Tab>('aberto')
  const [open, setOpen] = useState<string | null>(null)
  const today = todayISO()

  const valid = useMemo(() => (data?.book ?? []).filter((e) => {
    const c = data?.cards.get(e.cardId)
    return c && c.validation === 'validado' && !c.suspended
  }), [data])
  const shown = valid.filter((e) => inTab(e, tab))
  const isLeg = (id: string) => id.startsWith(LEG_PREFIX) || id.startsWith(Q_PREFIX)
  const todayIds = openSince(valid, today).map((e) => e.cardId).filter((id) => !isLeg(id))
  const weekIds = openSince(valid, addDays(today, -6)).map((e) => e.cardId).filter((id) => !isLeg(id))
  const sureIds = valid.filter((e) => e.sure && e.status === 'aberto' && !isLeg(e.cardId)).map((e) => e.cardId)
  const recurIds = valid.filter((e) => e.recurrent && !isLeg(e.cardId)).map((e) => e.cardId)
  const legOpen = valid.filter((e) => e.status === 'aberto' && e.cardId.startsWith(LEG_PREFIX)).map((e) => e.cardId)
  const qOpen = valid.filter((e) => e.status === 'aberto' && e.cardId.startsWith(Q_PREFIX)).map((e) => e.cardId)

  if (!data) return <Page title="Caderno de erros" purpose="Carregando…" />
  return (
    <Page title="Caderno de erros" purpose="Tudo o que você errou nos cartões e nos treinos de legislação, para entender o porquê e refazer até acertar.">
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <Redo ids={todayIds} label="Refazer erros de hoje" title="Erros de hoje" primary />
        <Redo ids={weekIds} label="Refazer erros da semana" title="Erros da semana" />
        <Redo ids={recurIds} label="Refazer recorrentes" title="Erros recorrentes" />
        {sureIds.length > 0 && <Redo ids={sureIds} label="Refazer os que errei com certeza" title="Erros com certeza" />}
        {legOpen.length > 0 && <Redo ids={legOpen} label="Refazer erros de legislação" title="" legis />}
        {qOpen.length > 0 && <Link to={`/questoes/treino?ids=${qOpen.slice(0, 40).join(',')}`} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold text-navy"><Repeat2 size={18} aria-hidden /> Refazer questões erradas ({Math.min(40, qOpen.length)})</Link>}
      </div>
      <p className="mb-3 text-xs text-muted">Um erro sai do caderno quando você acerta (Bom ou Fácil) em {RESOLVE_DAYS} dias diferentes depois dele. Recorrente = errou 2 vezes ou mais e ainda está aberto. "Errou com certeza" = errou dizendo-se seguro: é o erro mais perigoso na prova.</p>

      <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
        {TABS.map(([k, label]) => {
          const n = valid.filter((e) => inTab(e, k)).length
          return (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-medium ${tab === k ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{label} ({n})</button>
          )
        })}
      </div>

      {shown.length === 0
        ? <Card><p className="text-sm text-muted">{tab === 'resolvido' ? 'Nenhum erro resolvido ainda.' : 'Nenhum erro aqui. Quando você marcar "Errei" num cartão, ele aparece neste caderno.'}</p></Card>
        : (
          <ul className="grid gap-2">
            {shown.slice(0, 200).map((e) => (
              <Entry key={e.cardId} e={e} card={data.cards.get(e.cardId)!} note={data.notes.get(e.cardId) ?? ''} open={open === e.cardId} onToggle={() => setOpen(open === e.cardId ? null : e.cardId)} />
            ))}
          </ul>
        )}
    </Page>
  )
}

function Redo({ ids, label, title, primary, legis }: { ids: string[]; label: string; title: string; primary?: boolean; legis?: boolean }) {
  const list = ids.slice(0, legis ? 10 : MAX)
  const on = list.length > 0
  const Icon = primary ? Undo2 : Repeat2
  return (
    <Link to={!on ? '#' : legis ? `/legislacao/treino?refazer=${encodeURIComponent(list.join(','))}` : `/estudar/sessao?cartoes=${list.join(',')}&titulo=${encodeURIComponent(title)}`} aria-disabled={!on}
      className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold ${!on ? 'pointer-events-none bg-line text-muted' : primary ? 'bg-navy text-paper' : 'border border-line bg-card text-navy'}`}>
      <Icon size={18} aria-hidden /> {label} ({Math.min(ids.length, legis ? 10 : MAX)})
    </Link>
  )
}

function Entry({ e, card, note, open, onToggle }: { e: ErrorEntry; card: TCard; note: string; open: boolean; onToggle: () => void }) {
  const names = useNames()
  const [text, setText] = useState(note)
  const [saved, setSaved] = useState(false)
  return (
    <li>
      <Card className="p-0">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 block font-medium">{card.type === 'cloze' ? card.front.replace(/\{\{(.+?)\}\}/g, '[…]') : card.front}</span>
            <span className="mt-1 block text-xs text-muted">
              {names.full(card.itemCode)} · errou {e.count}× · último {fmtDate(e.lastErrAt.slice(0, 10))}
              {e.status === 'aberto' && e.okDaysAfter > 0 ? ` · acertou em ${e.okDaysAfter} de ${RESOLVE_DAYS} dias` : ''}
              {note ? ' · com nota' : ''}
            </span>
          </span>
          {e.sure && e.status === 'aberto' && <span className="shrink-0 rounded-md bg-bad/15 px-1.5 py-0.5 text-[0.7rem] font-semibold text-bad">errou com certeza</span>}
          {e.recurrent && <span className="shrink-0 rounded-md bg-amber/15 px-1.5 py-0.5 text-[0.7rem] font-semibold text-amber">recorrente</span>}
          <ChevronDown size={18} className={`mt-0.5 shrink-0 text-muted transition ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
        {open && (
          <div className="border-t border-line p-4">
            <CardFront card={card} />
            {e.given && <p className="mt-3 text-sm"><b className="text-bad">Sua resposta: </b>{e.given}</p>}
            <p className="mb-1 mt-3 text-xs font-semibold uppercase tracking-wide text-ok">Correta</p>
            <CardBack card={card} />
            <CardExtras card={card} />
            <label className="mb-1 mt-4 flex items-center gap-1.5 text-sm font-medium"><NotebookPen size={16} aria-hidden /> Por que errei?</label>
            <textarea className={`${field} min-h-[72px]`} value={text} placeholder="Ex.: confundi avanço com afastamento" onChange={(ev) => { setText(ev.target.value); setSaved(false) }} />
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={async () => { await saveErrorNote(card.id, text); setSaved(true) }}
                className="min-h-[44px] rounded-xl bg-navy px-4 text-sm font-semibold text-paper">Salvar nota</button>
              <Link to={card.id.startsWith(Q_PREFIX) ? `/questoes/treino?ids=${card.id}` : card.id.startsWith(LEG_PREFIX) ? `/legislacao/treino?refazer=${encodeURIComponent(card.id)}` : `/estudar/sessao?cartoes=${card.id}&titulo=${encodeURIComponent('Refazer este cartão')}`} className="flex min-h-[44px] items-center rounded-xl border border-line bg-card px-4 text-sm font-medium text-navy">Refazer agora</Link>
              {saved && <span className="text-xs text-ok">Salva</span>}
            </div>
          </div>
        )}
      </Card>
    </li>
  )
}
