import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Card, Page } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary } from '../../ui/Sheet'
import { conceptMap, type ConceptMap } from '../../data/conceptmap'
import { useNames } from '../../data/names'
import { STATUS_LABEL, type DimStatus } from '../../domain/dimensions'
import type { ConceptState } from '../../domain/conceptmap'

const ST: Record<DimStatus, string> = {
  ok: 'bg-ok/15 text-ok border-ok/40', parcial: 'bg-amber/15 text-amber border-amber/40', fraco: 'bg-bad/15 text-bad border-bad/40',
  nao_testado: 'bg-line text-muted border-line', sem_material: 'bg-card text-muted border-dashed border-line',
}
const FILL: Record<DimStatus, [string, string]> = {
  ok: ['#e3f1ea', '#2e7d5b'], parcial: ['#f8ecd9', '#c9821f'], fraco: ['#f5dddd', '#b23b3b'], nao_testado: ['#eceae4', '#5b6673'], sem_material: ['#ffffff', '#9aa4ae'],
}
type Tab = 'comece' | 'materia' | 'dependencias'

/** RF-19: disciplinas → itens → conceitos, com dependências e lacunas. */
export function ConceptMapPage() {
  const m = useLiveQuery(() => conceptMap(), [])
  const [tab, setTab] = useState<Tab>('comece')
  const [sel, setSel] = useState<string | null>(null)
  if (!m) return <Page title="Mapa de conhecimento" purpose="Carregando…" />
  if (!m.states.size) return <Page title="Mapa de conhecimento" purpose="Os conceitos ainda não chegaram a este aparelho."><Card><p className="text-sm text-muted">Sincronize em Ajustes.</p></Card></Page>
  const counts = Object.fromEntries((['ok', 'parcial', 'fraco', 'nao_testado'] as DimStatus[]).map((s) => [s, [...m.states.values()].filter((x) => x.status === s).length])) as Record<DimStatus, number>
  return (
    <Page wide title="Mapa de conhecimento" purpose="Como os conceitos se apoiam uns nos outros e onde estão as lacunas, pelas suas respostas.">
      <p className="mb-3 text-xs text-muted">Por que funciona: aprender um conceito com a base fraca não fixa; o mapa mostra o que estudar primeiro e treina as relações entre os assuntos.</p>
      <div className="mb-3 grid grid-cols-4 gap-1 text-center text-xs">
        {(['ok', 'parcial', 'fraco', 'nao_testado'] as DimStatus[]).map((s) => <div key={s} className={`rounded-lg border px-1 py-2 ${ST[s]}`}><b className="block text-lg">{counts[s]}</b>{STATUS_LABEL[s]}</div>)}
      </div>
      <div className="mb-4 grid grid-cols-3 gap-2" role="tablist">
        {([['comece', 'Comece por aqui'], ['materia', 'Por matéria'], ['dependencias', 'Dependências']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[44px] rounded-xl text-sm font-semibold ${tab === k ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{l}</button>
        ))}
      </div>
      {tab === 'comece' && <Start m={m} onOpen={setSel} />}
      {tab === 'materia' && <ByArea m={m} onOpen={setSel} />}
      {tab === 'dependencias' && <Graph m={m} onOpen={setSel} />}
      {sel && m.states.get(sel) && <Detail m={m} s={m.states.get(sel)!} onOpen={setSel} onClose={() => setSel(null)} />}
    </Page>
  )
}

function Chip({ s, onOpen }: { s: ConceptState; onOpen: (k: string) => void }) {
  return <button type="button" onClick={() => onOpen(s.entry.key)} className={`min-h-[36px] rounded-lg border px-2 py-1 text-left text-sm ${ST[s.status]}`}>{s.entry.title}</button>
}

function Start({ m, onOpen }: { m: ConceptMap; onOpen: (k: string) => void }) {
  const get = (k: string) => m.states.get(k)!
  const block = (title: string, hint: string, keys: string[]) => (
    <section className="mb-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <p className="mb-2 text-xs text-muted">{hint}</p>
      {keys.length ? <div className="flex flex-wrap gap-2">{keys.map((k) => <Chip key={k} s={get(k)} onOpen={onOpen} />)}</div> : <p className="text-sm text-muted">Nada aqui agora.</p>}
    </section>
  )
  return (
    <>
      {block('1. Reforce a base', 'Fracos ou não testados que sustentam outros conceitos.', m.gaps.base)}
      {m.gaps.shaky.length > 0 && <section className="mb-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Atenção: base fraca</h2>
        <p className="mb-2 text-xs text-muted">Você já pratica estes, mas um pré-requisito está fraco.</p>
        <ul className="grid gap-2">{m.gaps.shaky.map((x) => <li key={x.key} className="text-sm"><Chip s={get(x.key)} onOpen={onOpen} /> <span className="text-muted">← {x.weakPrereqs.map((k) => get(k).entry.title).join(', ')}</span></li>)}</ul>
      </section>}
      {block('2. Pronto para avançar', 'A base está ok; falta firmar o próprio conceito.', m.gaps.next)}
    </>
  )
}

function ByArea({ m, onOpen }: { m: ConceptMap; onOpen: (k: string) => void }) {
  const names = useNames()
  const groups = useMemo(() => {
    const g = new Map<string, Map<string, ConceptState[]>>()
    for (const s of m.states.values()) {
      const item = s.entry.d.items[0]!
      const area = g.get(s.entry.d.area) ?? new Map<string, ConceptState[]>()
      area.set(item, [...(area.get(item) ?? []), s])
      g.set(s.entry.d.area, area)
    }
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt', { numeric: true }))
  }, [m])
  return (
    <>{groups.map(([area, items]) => (
      <section key={area} className="mb-4">
        <h2 className="mb-2 text-sm font-semibold text-muted">{names.disc(area)}</h2>
        <Card className="p-0"><ul className="divide-y divide-line">
          {[...items.entries()].map(([item, list]) => (
            <li key={item} className="px-4 py-3"><p className="mb-2 text-sm font-medium">{names.item(item)}</p>
              <div className="flex flex-wrap gap-2">{list.map((s) => <Chip key={s.entry.key} s={s} onOpen={onOpen} />)}</div></li>
          ))}
        </ul></Card>
      </section>
    ))}</>
  )
}

/** Grafo em camadas da esquerda (base, sem pré-requisitos) para a direita; toque num conceito para ver os detalhes. */
function Graph({ m, onOpen }: { m: ConceptMap; onOpen: (k: string) => void }) {
  const W = 140, H = 38, GX = 44, GY = 10
  const layout = useMemo(() => {
    const cols = new Map<number, ConceptState[]>()
    for (const s of m.states.values()) cols.set(s.layer, [...(cols.get(s.layer) ?? []), s])
    const pos = new Map<string, { x: number; y: number }>()
    const maxN = Math.max(...[...cols.values()].map((r) => r.length))
    const height = maxN * (H + GY) + GY
    const avg = (ys: (number | undefined)[]) => { const v = ys.filter((y): y is number => y !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
    const place = (l: number, key: (s: ConceptState) => number) => {
      const col = cols.get(l)!
      col.sort((a, b) => key(a) - key(b) || a.entry.title.localeCompare(b.entry.title, 'pt'))
      const off = (height - col.length * (H + GY) + GY) / 2
      col.forEach((s, i) => pos.set(s.entry.key, { x: GY + l * (W + GX), y: off + i * (H + GY) }))
    }
    const order = [...cols.keys()].sort((a, b) => a - b)
    // ida: baricentro dos pré-requisitos; volta: a base segue a média dos dependentes; ida de novo (menos cruzamentos)
    const byPre = (s: ConceptState) => avg(s.entry.d.prereqs.map((p) => pos.get(p.key)?.y))
    for (const l of order) place(l, byPre)
    place(order[0]!, (s) => avg(s.dependents.map((k) => pos.get(k)?.y)))
    for (const l of order.slice(1)) place(l, byPre)
    return { pos, width: GY + (Math.max(...cols.keys()) + 1) * (W + GX) - GX + GY, height }
  }, [m])
  const wrap = (t: string) => { const w = t.split(' '); const a: string[] = ['']; for (const x of w) { if ((a[a.length - 1] + ' ' + x).trim().length > 21 && a[a.length - 1]) a.push(x); else a[a.length - 1] = (a[a.length - 1] + ' ' + x).trim() } return a.slice(0, 2) }
  return (
    <>
      <p className="mb-2 text-xs text-muted">Base à esquerda → conceitos que dependem dela à direita. Arraste para os lados se não couber.</p>
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <svg width={layout.width} height={layout.height} role="img" aria-label="Grafo de dependências dos conceitos">
          {[...m.states.values()].flatMap((s) => s.entry.d.prereqs.filter((p) => layout.pos.has(p.key)).map((p) => {
            const a = layout.pos.get(p.key)!, b = layout.pos.get(s.entry.key)!
            const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2
            return <path key={p.key + '>' + s.entry.key} d={`M${x1},${y1} C${x1 + GX / 2},${y1} ${x2 - GX / 2},${y2} ${x2},${y2}`} fill="none" stroke="#b9c3cc" strokeWidth={1.4} />
          }))}
          {[...m.states.values()].map((s) => {
            const p = layout.pos.get(s.entry.key)!
            const [f, st] = FILL[s.status]
            return (
              <g key={s.entry.key} onClick={() => onOpen(s.entry.key)} style={{ cursor: 'pointer' }} role="button" aria-label={`${s.entry.title}: ${STATUS_LABEL[s.status]}`}>
                <rect x={p.x} y={p.y} width={W} height={H} rx={8} fill={f} stroke={st} strokeWidth={1.5} strokeDasharray={s.status === 'sem_material' ? '4 3' : undefined} />
                {wrap(s.entry.title).map((t, i, arr) => <text key={i} x={p.x + W / 2} y={p.y + H / 2 + (i - (arr.length - 1) / 2) * 13 + 4} textAnchor="middle" fontSize={11} fill="#1b2430">{t}</text>)}
              </g>
            )
          })}
        </svg>
      </div>
    </>
  )
}

function Detail({ m, s, onOpen, onClose }: { m: ConceptMap; s: ConceptState; onOpen: (k: string) => void; onClose: () => void }) {
  const names = useNames()
  const tr = m.train.get(s.entry.key) ?? { cards: [], questions: [] }
  const r = s.result
  return (
    <Sheet title={s.entry.title} onClose={onClose}>
      <p className="mb-2 text-sm">{s.entry.d.summary}</p>
      <p className="mb-3 text-sm"><span className={`rounded border px-1.5 py-0.5 text-xs font-semibold ${ST[s.status]}`}>{STATUS_LABEL[s.status]}</span> <span className="text-muted">{r.why}{r.next ? ` ${r.next}` : ''}</span></p>
      {s.entry.d.prereqs.length > 0 && <>
        <p className="mb-1 text-sm font-medium">Depende de</p>
        <ul className="mb-3 grid gap-2">{s.entry.d.prereqs.map((p) => { const ps = m.states.get(p.key); return ps ? <li key={p.key} className="text-sm"><Chip s={ps} onOpen={onOpen} /><span className="mt-1 block text-muted">{p.why}</span></li> : null })}</ul>
      </>}
      {s.dependents.length > 0 && <>
        <p className="mb-1 text-sm font-medium">É base para</p>
        <div className="mb-3 flex flex-wrap gap-2">{s.dependents.map((k) => <Chip key={k} s={m.states.get(k)!} onOpen={onOpen} />)}</div>
      </>}
      <p className="mb-3 text-xs text-muted">Aparece em: {s.entry.d.items.map((i) => names.item(i)).join(' · ')}. {tr.cards.length} cartões e {tr.questions.length} questões tratam dele.</p>
      <div className="grid gap-2">
        {tr.cards.length > 0 && <Link className={btnPrimary} to={`/estudar/sessao?cartoes=${tr.cards.slice(0, 20).join(',')}&titulo=${encodeURIComponent(s.entry.title)}`}>Treinar {Math.min(20, tr.cards.length)} cartões</Link>}
        {tr.questions.length > 0 && <Link className={btnSecondary} to={`/questoes/treino?ids=${tr.questions.slice(0, 10).join(',')}`}>Resolver {Math.min(10, tr.questions.length)} questões</Link>}
      </div>
    </Sheet>
  )
}
