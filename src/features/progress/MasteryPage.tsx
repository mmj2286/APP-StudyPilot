import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Dumbbell } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { masteryAll } from '../../data/mastery'
import { LEVEL_LABEL, LEVEL_ORDER, levelCounts, type ItemMastery, type MasteryLevel } from '../../domain/mastery'
import { disciplineOf } from '../../domain/session'
import { DIM_HINT, DIM_LABEL, DIMS, STATUS_LABEL, type Dim, type DimStatus, type ItemDims } from '../../domain/dimensions'
import { db } from '../../data/db'

const LEVEL_STYLE: Record<MasteryLevel, string> = {
  nao_iniciado: 'bg-line text-muted', estudado: 'bg-amber/15 text-amber', revisado: 'bg-navy/10 text-navy', consolidacao: 'bg-ok/15 text-ok', dominado: 'bg-ok text-paper',
}

const DIM_STYLE: Record<DimStatus, string> = {
  sem_material: 'border border-dashed border-line text-muted', nao_testado: 'bg-line text-muted', fraco: 'bg-bad/15 text-bad', parcial: 'bg-amber/15 text-amber', ok: 'bg-ok/15 text-ok',
}
const DIM_SHORT: Record<Dim, string> = { memorizar: 'M', resolver: 'R', relacionar: 'Rl' }

function DimChips({ d }: { d: ItemDims }) {
  return (
    <span className="flex shrink-0 gap-0.5" aria-label={DIMS.map((k) => `${DIM_LABEL[k]}: ${STATUS_LABEL[d.dims[k].status]}`).join('; ')}>
      {DIMS.map((k) => <span key={k} title={`${DIM_LABEL[k]}: ${STATUS_LABEL[d.dims[k].status]}`} className={`flex h-6 min-w-[1.5rem] items-center justify-center rounded px-1 text-[0.65rem] font-bold ${DIM_STYLE[d.dims[k].status]}`}>{DIM_SHORT[k]}</span>)}
    </span>
  )
}

type DimFilter = '' | 'aprendido' | Dim

/** Domínio por item (RF-11, RF-15): nível, 3 dimensões, porquê e o que falta, por matéria. */
export function MasteryPage() {
  const data = useLiveQuery(async () => {
    const [m, ds] = await Promise.all([masteryAll(), db.disciplines.toArray()])
    return { ...m, disc: new Map(ds.filter((d) => !d.deletedAt).map((d) => [d.code as string, d.name as string])) }
  }, [])
  const [open, setOpen] = useState<string | null>(null)
  const [filter, setFilter] = useState<MasteryLevel | ''>('')
  const [dimF, setDimF] = useState<DimFilter>('')
  const groups = useMemo(() => {
    const m = new Map<string, ItemMastery[]>()
    const passDim = (code: string) => { const d = data?.dims.get(code); if (!dimF) return true; if (!d) return false; return dimF === 'aprendido' ? d.learned : d.gaps.includes(dimF) }
    for (const it of data?.list ?? []) if ((!filter || it.level === filter) && passDim(it.itemCode)) m.set(disciplineOf(it.itemCode), [...(m.get(disciplineOf(it.itemCode)) ?? []), it])
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt', { numeric: true }))
  }, [data, filter, dimF])
  if (!data) return <Page title="Domínio por item" purpose="Carregando…" />
  const counts = levelCounts(data.list)
  const all = [...data.dims.values()]
  const learned = all.filter((d) => d.learned).length
  const gapCount = (k: Dim) => all.filter((d) => d.gaps.includes(k)).length
  return (
    <Page title="Domínio por item" purpose="O que você realmente aprendeu e ainda consegue lembrar, item por item, e o que falta.">
      <Card className="mb-3">
        <p className="text-sm text-muted">Aprendido de verdade (todas as dimensões ok)</p>
        <p className="text-3xl font-semibold text-ok">{learned} <span className="text-base font-normal text-muted">de {all.length} itens</span></p>
        <p className="mt-1 text-xs text-muted">Ler o resumo não conta: cada dimensão só sobe com respostas, e respostas antigas ou chutadas perdem valor.</p>
      </Card>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Filtrar por dimensão">
        {(['aprendido', ...DIMS] as DimFilter[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={dimF === k} onClick={() => setDimF(dimF === k ? '' : k)}
            className={`min-h-[52px] rounded-xl border px-2 text-left text-xs ${dimF === k ? 'border-navy ring-2 ring-navy' : 'border-line bg-card'}`}>
            {k === 'aprendido' ? <><b className="block text-sm">Aprendidos</b>{learned} itens</> : <><b className="block text-sm">{DIM_LABEL[k as Dim]}</b>{gapCount(k as Dim)} a melhorar</>}
          </button>
        ))}
      </div>
      <p className="mb-3 text-xs text-muted"><b>M</b> memorizar (cartões) · <b>R</b> resolver (questões) · <b>Rl</b> relacionar (casos e contrastes). Cor: <span className="text-ok">ok</span> · <span className="text-amber">parcial</span> · <span className="text-bad">fraco</span> · cinza = não testado · tracejado = sem material.</p>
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
                      <span className="min-w-0 flex-1"><span className="block text-[0.95rem] leading-snug">{data.titles.get(it.itemCode) ?? ''}</span></span>
                      {data.dims.get(it.itemCode) && <DimChips d={data.dims.get(it.itemCode)!} />}
                      <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold ${LEVEL_STYLE[it.level]}`}>{LEVEL_LABEL[it.level]}</span>
                      <ChevronDown size={16} className={`shrink-0 text-muted transition ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-sm">
                        <p><b>Por quê:</b> {it.why}</p>
                        {it.next.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{it.next.map((n) => <li key={n}>{n}</li>)}</ul>}
                        <p className="mt-2 text-xs text-muted">{it.cards} cartões aprovados · {it.seen} já vistos{it.openRecurrent ? ` · ${it.openRecurrent} erro(s) recorrente(s) aberto(s)` : ''}</p>
                        {data.dims.get(it.itemCode) && <DimDetail d={data.dims.get(it.itemCode)!} mat={data.material.get(it.itemCode)} />}
                        {it.cards > 0 && <Link to={`/estudar/cartoes?item=${encodeURIComponent(it.itemCode)}`} className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-card px-3 font-semibold text-navy"><Dumbbell size={18} aria-hidden /> Treinar cartões do item</Link>}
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

const TRAIN = 10
function DimDetail({ d, mat }: { d: ItemDims; mat?: { questions: string[]; relCards: string[]; relQuestions: string[] } }) {
  const link = 'inline-flex min-h-[40px] items-center rounded-lg border border-line bg-card px-2.5 text-xs font-semibold text-navy'
  return (
    <ul className="mt-3 grid gap-2">
      {DIMS.map((k) => {
        const r = d.dims[k]
        return (
          <li key={k} className="rounded-xl border border-line p-2.5">
            <div className="flex items-center justify-between gap-2"><b>{DIM_LABEL[k]}</b><span className={`rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${DIM_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span></div>
            <p className="text-xs text-muted">{DIM_HINT[k]}</p>
            {k !== 'memorizar' && <p className="mt-1 text-xs">{r.why}</p>}
            {r.next && k !== 'memorizar' && <p className="text-xs text-muted">{r.next}</p>}
            <div className="mt-1.5 flex flex-wrap gap-2">
              {k === 'resolver' && !!mat?.questions.length && <Link className={link} to={`/questoes/treino?ids=${mat.questions.slice(0, TRAIN).join(',')}`}>Resolver {Math.min(TRAIN, mat.questions.length)} questões</Link>}
              {k === 'relacionar' && !!mat?.relCards.length && <Link className={link} to={`/estudar/sessao?cartoes=${mat.relCards.slice(0, TRAIN).join(',')}&titulo=${encodeURIComponent('Relacionar')}`}>Casos e contrastes ({Math.min(TRAIN, mat.relCards.length)})</Link>}
              {k === 'relacionar' && !!mat?.relQuestions.length && <Link className={link} to={`/questoes/treino?ids=${mat.relQuestions.slice(0, TRAIN).join(',')}`}>Questões de caso ({Math.min(TRAIN, mat.relQuestions.length)})</Link>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
