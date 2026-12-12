import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Dumbbell } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { masteryAll } from '../../data/mastery'
import { LEVEL_LABEL, LEVEL_ORDER, levelCounts, type ItemMastery, type MasteryLevel } from '../../domain/mastery'
import { disciplineOf } from '../../domain/session'
import { db } from '../../data/db'

const LEVEL_STYLE: Record<MasteryLevel, string> = {
  nao_iniciado: 'bg-line text-muted', estudado: 'bg-amber/15 text-amber', revisado: 'bg-navy/10 text-navy', consolidacao: 'bg-ok/15 text-ok', dominado: 'bg-ok text-paper',
}

/** Domínio por item (RF-11): nível, porquê e o que falta, por matéria. */
export function MasteryPage() {
  const data = useLiveQuery(async () => {
    const [m, ds] = await Promise.all([masteryAll(), db.disciplines.toArray()])
    return { ...m, disc: new Map(ds.filter((d) => !d.deletedAt).map((d) => [d.code as string, `${d.code} – ${d.name}`])) }
  }, [])
  const [open, setOpen] = useState<string | null>(null)
  const [filter, setFilter] = useState<MasteryLevel | ''>('')
  const groups = useMemo(() => {
    const m = new Map<string, ItemMastery[]>()
    for (const it of data?.list ?? []) if (!filter || it.level === filter) m.set(disciplineOf(it.itemCode), [...(m.get(disciplineOf(it.itemCode)) ?? []), it])
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt', { numeric: true }))
  }, [data, filter])
  if (!data) return <Page title="Domínio por item" purpose="Carregando…" />
  const counts = levelCounts(data.list)
  return (
    <Page title="Domínio por item" purpose="Em que nível está cada item do edital, por quê e o que falta para subir.">
      <div className="mb-4 grid grid-cols-5 gap-1" role="radiogroup" aria-label="Filtrar por nível">
        {LEVEL_ORDER.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={filter === l} onClick={() => setFilter(filter === l ? '' : l)}
            className={`flex min-h-[64px] flex-col items-center justify-center rounded-xl px-1 text-center ${filter === l ? 'ring-2 ring-navy' : ''} ${LEVEL_STYLE[l]}`}>
            <span className="text-lg font-semibold">{counts[l]}</span><span className="text-[0.62rem] leading-tight">{LEVEL_LABEL[l]}</span>
          </button>
        ))}
      </div>
      {groups.map(([d, items]) => (
        <section key={d} className="mb-4">
          <h2 className="mb-2 text-sm font-semibold text-muted">{data.disc.get(d) ?? d}</h2>
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {items.sort((a, b) => a.itemCode.localeCompare(b.itemCode, 'pt', { numeric: true })).map((it) => {
                const isOpen = open === it.itemCode
                return (
                  <li key={it.itemCode}>
                    <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : it.itemCode)} className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left">
                      <span className="min-w-0 flex-1"><span className="block text-[0.95rem] leading-snug"><b className="font-semibold">{it.itemCode}</b> {data.titles.get(it.itemCode) ?? ''}</span></span>
                      <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold ${LEVEL_STYLE[it.level]}`}>{LEVEL_LABEL[it.level]}</span>
                      <ChevronDown size={16} className={`shrink-0 text-muted transition ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-sm">
                        <p><b>Por quê:</b> {it.why}</p>
                        {it.next.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{it.next.map((n) => <li key={n}>{n}</li>)}</ul>}
                        <p className="mt-2 text-xs text-muted">{it.cards} cartões aprovados · {it.seen} já vistos{it.openRecurrent ? ` · ${it.openRecurrent} erro(s) recorrente(s) aberto(s)` : ''}</p>
                        {it.cards > 0 && <Link to={`/estudar/cartoes?item=${encodeURIComponent(it.itemCode)}`} className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-card px-3 font-semibold text-navy"><Dumbbell size={18} aria-hidden /> Treinar este item</Link>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>
        </section>
      ))}
      <p className="text-xs text-muted">Critérios atuais: consolidação ≥ {Math.round(data.criteria.consolidAcc * 100)}% em {data.criteria.consolidDays}+ dias; domínio ≥ {Math.round(data.criteria.masterAcc * 100)}% em {data.criteria.masterAttempts}+ respostas, {data.criteria.masterDays}+ dias, {data.criteria.masterSpanDays}+ dias de intervalo e retenção ≥ {Math.round(data.criteria.masterRetention * 100)}%. Ajuste em <Link to="/ajustes" className="underline">Ajustes</Link>.</p>
    </Page>
  )
}
