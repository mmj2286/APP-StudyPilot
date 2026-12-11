import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Pencil, X } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { field } from '../../ui/Sheet'
import { listCards, planOrder, setValidation, type TCard } from '../../data/cards'
import { listBibItems } from '../../data/library'
import { CardBack, CardExtras, CardFront, TYPE_LABEL } from './CardView'
import { CardEditor } from './CardEditor'

/** Fila de validação de rascunhos (RF-05): ✓ aprovar · ✎ editar · ✕ rejeitar. */
export function ValidatePage() {
  const [params, setParams] = useSearchParams()
  const data = useLiveQuery(async () => ({ cards: await listCards(), order: await planOrder(), titles: new Map((await listBibItems()).map((b) => [b.itemCode, b.title])) }), [])
  const [editing, setEditing] = useState<TCard | null>(null)
  const [done, setDone] = useState(0)
  const section = params.get('secao')

  const drafts = useMemo(() => (data?.cards ?? []).filter((c) => c.validation === 'rascunho'), [data])
  const items = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of drafts) m.set(c.itemCode, (m.get(c.itemCode) ?? 0) + 1)
    return [...m].sort((a, b) => (data?.order.get(a[0]) ?? 1e9) - (data?.order.get(b[0]) ?? 1e9))
  }, [drafts, data])
  const item = params.get('item') ?? items[0]?.[0] ?? ''
  const list = drafts.filter((c) => (section ? c.summarySectionId === section : c.itemCode === item))
  const card = list[0]
  const titleOf = (code: string) => data?.titles.get(code)

  async function act(v: 'validado' | 'rejeitado') {
    if (!card) return
    await setValidation(card, v)
    setDone((d) => d + 1)
  }

  return (
    <Page title="Validar rascunhos" purpose="Aprove o que vale a pena memorizar; edite para deixar uma informação por cartão; rejeite o resto.">
      {data === undefined ? null : drafts.length === 0 ? (
        <Card><p>Nenhum rascunho para validar. 🎉</p><Link to="/estudar" className="mt-3 inline-block font-medium text-navy underline">Voltar para Estudar</Link></Card>
      ) : (
        <>
          {!section ? (
            <>
            <label className="mb-3 block text-sm font-medium">Item (na ordem do plano)
              <select className={field} value={item} onChange={(e) => setParams({ item: e.target.value })}>
                {items.map(([code, n]) => <option key={code} value={code}>{code}{titleOf(code) ? ` · ${titleOf(code)}` : ''} — {n} rascunho{n > 1 ? 's' : ''}</option>)}
              </select>
            </label>
            {titleOf(item) && <p className="-mt-1 mb-3 text-sm"><b>{item}</b> · {titleOf(item)}</p>}
            </>
          ) : (
            <p className="mb-3 text-sm text-muted">Rascunhos de uma seção do resumo · <button type="button" className="font-medium text-navy underline" onClick={() => setParams({})}>ver todos</button></p>
          )}
          <p className="mb-2 text-sm text-muted">{list.length} restante{list.length === 1 ? '' : 's'}{done ? ` · ${done} decididos agora` : ''}</p>
          {card ? (
            <>
              <Card className="p-5">
                <p className="mb-1 text-sm font-semibold text-navy">{card.itemCode}{titleOf(card.itemCode) ? ` · ${titleOf(card.itemCode)}` : ''}</p>
                <p className="mb-3 text-xs font-medium text-muted">{TYPE_LABEL[card.type]} · {card.source.locator}{card.tags.includes('mudança') && <span className="ml-2 font-semibold text-bad">★ mudança</span>}</p>
                <CardFront card={card} />
                <div className="mt-4 border-t border-line pt-4"><CardBack card={card} /><CardExtras card={card} /></div>
                {card.summarySectionId && (
                  <Link to={`/resumo/${card.summarySectionId.split('#')[0]}?s=${card.summarySectionId.split('#')[1]}`} className="mt-3 inline-block text-sm font-medium text-navy underline">Ver no resumo</Link>
                )}
              </Card>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <button type="button" onClick={() => act('rejeitado')} className="flex min-h-[56px] flex-col items-center justify-center rounded-xl border border-line bg-card text-sm font-semibold text-bad"><X size={20} aria-hidden /> Rejeitar</button>
                <button type="button" onClick={() => setEditing(card)} className="flex min-h-[56px] flex-col items-center justify-center rounded-xl border border-line bg-card text-sm font-semibold text-navy"><Pencil size={20} aria-hidden /> Editar</button>
                <button type="button" onClick={() => act('validado')} className="flex min-h-[56px] flex-col items-center justify-center rounded-xl bg-ok text-sm font-semibold text-white"><Check size={20} aria-hidden /> Aprovar</button>
              </div>
              <p className="mt-3 text-center text-xs text-muted">Bom cartão: uma informação só, resposta curta, faz sentido sem o resumo aberto.</p>
            </>
          ) : (
            <Card><p>Este item não tem mais rascunhos.</p></Card>
          )}
        </>
      )}
      {editing && <CardEditor initial={editing} title="Editar e aprovar" onClose={() => setEditing(null)} onSaved={() => setDone((d) => d + 1)} />}
    </Page>
  )
}
