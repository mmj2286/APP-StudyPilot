import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Layers, PauseCircle, PlayCircle, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Card, Page } from '../../ui/Page'
import { field } from '../../ui/Sheet'
import { listCards, setSuspended, statesMap, type TCard } from '../../data/cards'
import { listBibItems } from '../../data/library'
import { parseCloze } from '../../domain/session'
import { CardEditor } from './CardEditor'
import { TYPE_LABEL } from './CardView'
import { fmtDate } from '../../lib/dates'
import { cardsNeedingReview } from '../../data/legis'
import { useNames } from '../../data/names'

type F = 'validado' | 'rascunho' | 'rejeitado' | 'suspenso'
const FILTERS: [F, string][] = [['validado', 'Aprovados'], ['rascunho', 'Rascunhos'], ['suspenso', 'Suspensos'], ['rejeitado', 'Rejeitados']]

/** Treino por item: até TRAIN_MAX cartões aprovados, embaralhados (não depende do limite diário de novos). */
export const TRAIN_MAX = 30
export function trainIds(cards: { id: string }[], rnd: () => number = Math.random): string {
  const a = cards.map((c) => c.id)
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!] }
  return a.slice(0, TRAIN_MAX).join(',')
}

export function CardsPage() {
  const names = useNames()
  const data = useLiveQuery(async () => {
    const cards = await listCards()
    return { cards, states: await statesMap(), titles: new Map((await listBibItems()).map((b) => [b.itemCode, b.title])), stale: await cardsNeedingReview(cards) }
  }, [])
  const [f, setF] = useState<F>('validado')
  const [q, setQ] = useState('')
  const [sp] = useSearchParams()
  const [item, setItem] = useState(sp.get('item') ?? '')
  const [open, setOpen] = useState<TCard | null>(null)
  const items = useMemo(() => [...new Set((data?.cards ?? []).map((c) => c.itemCode))].sort(), [data])
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data?.cards ?? [])
      .filter((c) => (f === 'suspenso' ? c.suspended : c.validation === f && !(f === 'validado' && c.suspended)))
      .filter((c) => !item || c.itemCode === item)
      .filter((c) => !t || `${c.front} ${c.back}`.toLowerCase().includes(t))
      .slice(0, 300)
  }, [data, f, q, item])

  return (
    <Page title="Meus cartões" purpose="Encontre, edite ou suspenda cartões. Toque num cartão para editar.">
      <label className="relative mb-3 block">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nos cartões" aria-label="Buscar nos cartões" className="min-h-[44px] w-full rounded-xl border border-line bg-card pl-10 pr-3" />
      </label>
      <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={f === k} onClick={() => setF(k)} className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-medium ${f === k ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{label}</button>
        ))}
      </div>
      <select className={`${field} mb-4`} value={item} onChange={(e) => setItem(e.target.value)} aria-label="Filtrar por item">
        <option value="">Todos os itens</option>
        {items.map((i) => <option key={i} value={i}>{names.full(i)}</option>)}
      </select>
      {item && f === 'validado' && shown.length > 0 && (
        <Link to={`/estudar/sessao?cartoes=${trainIds(shown)}&titulo=${encodeURIComponent(`Treinar ${item}`)}`}
          className="mb-4 flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-navy px-4 font-semibold text-paper">
          <Layers size={18} aria-hidden /> Treinar {item} ({Math.min(shown.length, TRAIN_MAX)} cartões)
        </Link>
      )}
      <Card className="p-0">
        <ul className="divide-y divide-line">
          {shown.map((c) => {
            const s = data?.states.get(c.id)
            return (
              <li key={c.id} className="flex items-center gap-2 pr-2">
                <button type="button" onClick={() => setOpen(c)} className="min-w-0 flex-1 px-4 py-3 text-left">
                  <span className="block truncate text-[0.95rem]">{c.type === 'cloze' ? parseCloze(c.front).front : c.front}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{names.item(c.itemCode)} · {TYPE_LABEL[c.type]}{s && s.state !== 'new' ? ` · próxima: ${fmtDate(s.due.slice(0, 10), true)}` : ''}{data?.stale.has(c.id) ? <b className="text-amber"> · texto da norma mudou — revise</b> : null}</span>
                </button>
                {c.validation === 'validado' && (
                  <button type="button" aria-label={c.suspended ? 'Reativar' : 'Suspender'} onClick={() => setSuspended(c, !c.suspended)} className="flex h-11 w-11 items-center justify-center rounded-lg text-muted">
                    {c.suspended ? <PlayCircle size={20} /> : <PauseCircle size={20} />}
                  </button>
                )}
              </li>
            )
          })}
          {!shown.length && <li className="px-4 py-6 text-center text-sm text-muted">Nenhum cartão aqui.</li>}
        </ul>
      </Card>
      {shown.length >= 300 && <p className="mt-2 text-center text-xs text-muted">Mostrando 300 — use a busca ou o filtro por item.</p>}
      {open && <CardEditor initial={open} onClose={() => setOpen(null)} />}
    </Page>
  )
}
