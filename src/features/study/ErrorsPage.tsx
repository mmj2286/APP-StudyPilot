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

type Tab = 'aberto' | 'recorrente' | 'resolvido'
const TABS: [Tab, string][] = [['aberto', 'Abertos'], ['recorrente', 'Recorrentes'], ['resolvido', 'Resolvidos']]
const MAX = 40

/** Caderno de erros (RF-09): tudo o que você errou, com sua resposta, a correta e uma nota; refazer hoje/semana. */
export function ErrorsPage() {
  const data = useLiveQuery(async () => {
    const [book, cards, notes] = await Promise.all([errorBook(), listCards(), errorNotes()])
    return { book, cards: new Map(cards.map((c) => [c.id, c])), notes }
  }, [])
  const [tab, setTab] = useState<Tab>('aberto')
  const [open, setOpen] = useState<string | null>(null)
  const today = todayISO()

  const valid = useMemo(() => (data?.book ?? []).filter((e) => {
    const c = data?.cards.get(e.cardId)
    return c && c.validation === 'validado' && !c.suspended
  }), [data])
  const shown = valid.filter((e) => (tab === 'recorrente' ? e.recurrent : e.status === tab))
  const todayIds = openSince(valid, today).map((e) => e.cardId)
  const weekIds = openSince(valid, addDays(today, -6)).map((e) => e.cardId)
  const recurIds = valid.filter((e) => e.recurrent).map((e) => e.cardId)

  if (!data) return <Page title="Caderno de erros" purpose="Carregando…" />
  return (
    <Page title="Caderno de erros" purpose="Tudo o que você errou nos cartões, para entender o porquê e refazer até acertar.">
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <Redo ids={todayIds} label="Refazer erros de hoje" title="Erros de hoje" primary />
        <Redo ids={weekIds} label="Refazer erros da semana" title="Erros da semana" />
        <Redo ids={recurIds} label="Refazer recorrentes" title="Erros recorrentes" />
      </div>
      <p className="mb-3 text-xs text-muted">Um erro sai do caderno quando você acerta (Bom ou Fácil) em {RESOLVE_DAYS} dias diferentes depois dele. Recorrente = errou 2 vezes ou mais e ainda está aberto.</p>

      <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
        {TABS.map(([k, label]) => {
          const n = valid.filter((e) => (k === 'recorrente' ? e.recurrent : e.status === k)).length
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

function Redo({ ids, label, title, primary }: { ids: string[]; label: string; title: string; primary?: boolean }) {
  const list = ids.slice(0, MAX)
  const on = list.length > 0
  const Icon = primary ? Undo2 : Repeat2
  return (
    <Link to={on ? `/estudar/sessao?cartoes=${list.join(',')}&titulo=${encodeURIComponent(title)}` : '#'} aria-disabled={!on}
      className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold ${!on ? 'pointer-events-none bg-line text-muted' : primary ? 'bg-navy text-paper' : 'border border-line bg-card text-navy'}`}>
      <Icon size={18} aria-hidden /> {label} ({Math.min(ids.length, MAX)})
    </Link>
  )
}

function Entry({ e, card, note, open, onToggle }: { e: ErrorEntry; card: TCard; note: string; open: boolean; onToggle: () => void }) {
  const [text, setText] = useState(note)
  const [saved, setSaved] = useState(false)
  return (
    <li>
      <Card className="p-0">
        <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 block font-medium">{card.type === 'cloze' ? card.front.replace(/\{\{(.+?)\}\}/g, '[…]') : card.front}</span>
            <span className="mt-1 block text-xs text-muted">
              {card.itemCode} · errou {e.count}× · último {fmtDate(e.lastErrAt.slice(0, 10))}
              {e.status === 'aberto' && e.okDaysAfter > 0 ? ` · acertou em ${e.okDaysAfter} de ${RESOLVE_DAYS} dias` : ''}
              {note ? ' · com nota' : ''}
            </span>
          </span>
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
              <Link to={`/estudar/sessao?cartoes=${card.id}&titulo=${encodeURIComponent('Refazer este cartão')}`} className="flex min-h-[44px] items-center rounded-xl border border-line bg-card px-4 text-sm font-medium text-navy">Refazer agora</Link>
              {saved && <span className="text-xs text-ok">Salva</span>}
            </div>
          </div>
        )}
      </Card>
    </li>
  )
}
