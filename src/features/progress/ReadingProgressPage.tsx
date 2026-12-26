import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { readingProgress, type ItemProgress, type SumProgress } from '../../data/readingProgress'
import { useNames } from '../../data/names'
import { BSTATUS_LABEL, MAX_SESSION, type BlockStatus, type BlockSum } from '../../domain/readingBlocks'
import { BlockBadge } from '../reader/BlockBadge'

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`)
const BAR: Record<BlockStatus, string> = { ok: 'bg-ok', regular: 'bg-amber', fraco: 'bg-bad', refazer: 'bg-navy/50', nao_testado: 'bg-line' }
const ORDER: BlockStatus[] = ['ok', 'regular', 'fraco', 'refazer', 'nao_testado']

function Bar({ s }: { s: BlockSum }) {
  if (!s.blocks) return null
  return (
    <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-line" aria-label={ORDER.map((k) => `${s[k]} ${BSTATUS_LABEL[k]}`).join(', ')}>
      {ORDER.map((k) => s[k] ? <div key={k} className={BAR[k]} style={{ width: `${(s[k] / s.blocks) * 100}%` }} /> : null)}
    </div>
  )
}
function Line({ read, sections, s }: { read: number; sections: number; s: BlockSum }) {
  return <p className="text-xs text-muted">{read}/{sections} seções lidas · {s.tested}/{s.blocks} blocos testados · acerto {pct(s.acc)}{s.fraco ? ` · ${s.fraco} fraco${s.fraco > 1 ? 's' : ''}` : ''}{s.refazer ? ` · ${s.refazer} p/ refazer` : ''}</p>
}

/** RF-21: leitura e testes por bloco, da matéria até cada bloco do resumo. */
export function ReadingProgressPage() {
  const names = useNames()
  const data = useLiveQuery(() => readingProgress(), [])
  const [params] = useSearchParams()
  const focus = params.get('item')
  const [openD, setOpenD] = useState<Set<string>>(new Set())
  const [openI, setOpenI] = useState<Set<string>>(new Set(focus ? [focus] : []))
  useEffect(() => {
    if (!focus || !data) return
    setOpenD((x) => new Set([...x, focus.split('-')[0]!]))
    setTimeout(() => document.getElementById(`it-${focus}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 100)
  }, [focus, data])
  if (!data) return <Page title="Leitura e testes" purpose="Carregando…" />
  const all = data.discs
  const tog = (set: Set<string>, k: string, fn: (s: Set<string>) => void) => { const x = new Set(set); if (x.has(k)) x.delete(k); else x.add(k); fn(x) }
  return (
    <Page back={{ to: '/progresso', label: 'Progresso' }} title="Leitura e testes" purpose="Quanto você leu e como foi no último teste de cada bloco, por matéria, bibliografia e resumo.">
      <p className="mb-3 text-xs text-muted">Vale o último teste de cada bloco (mostra se você ainda lembra); a média aparece dentro do resumo. Bloco testado há mais de 30 dias vira "refazer". Chute não conta como acerto.</p>
      <div className="mb-4 flex flex-wrap gap-3 text-xs">{ORDER.map((k) => <span key={k} className="flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-full ${BAR[k]}`} />{BSTATUS_LABEL[k]}</span>)}</div>
      {all.map((d) => (
        <Card key={d.disc} className="mb-3 p-0">
          <button type="button" aria-expanded={openD.has(d.disc)} onClick={() => tog(openD, d.disc, setOpenD)} className="flex w-full items-start gap-2 px-4 py-3 text-left">
            {openD.has(d.disc) ? <ChevronDown size={18} className="mt-0.5 shrink-0" /> : <ChevronRight size={18} className="mt-0.5 shrink-0" />}
            <span className="min-w-0 flex-1"><b className="block">{names.disc(d.disc)}</b><Line read={d.read} sections={d.sections} s={d.sum} /><Bar s={d.sum} /></span>
          </button>
          {openD.has(d.disc) && <ul className="divide-y divide-line border-t border-line">{d.items.map((it) => <Item key={it.itemCode} it={it} open={openI.has(it.itemCode)} onToggle={() => tog(openI, it.itemCode, setOpenI)} />)}</ul>}
        </Card>
      ))}
    </Page>
  )
}

function Item({ it, open, onToggle }: { it: ItemProgress; open: boolean; onToggle: () => void }) {
  const names = useNames()
  return (
    <li id={`it-${it.itemCode}`} className="scroll-mt-20">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-start gap-2 px-4 py-3 pl-8 text-left">
        <span className="min-w-0 flex-1"><span className="block text-[0.95rem]">{names.item(it.itemCode)}</span><Line read={it.read} sections={it.sections} s={it.sum} /><Bar s={it.sum} /></span>
        {open ? <ChevronDown size={16} className="mt-1 shrink-0 text-muted" /> : <ChevronRight size={16} className="mt-1 shrink-0 text-muted" />}
      </button>
      {open && <div className="min-w-0 px-4 pb-4 pl-8">{it.summaries.map((s) => <Summary key={s.id} s={s} />)}</div>}
    </li>
  )
}

function Summary({ s }: { s: SumProgress }) {
  const weak = s.blocks.filter((b) => b.perf.status === 'fraco' || b.perf.status === 'refazer')
  return (
    <div className="mb-3 min-w-0 rounded-xl border border-line bg-paper p-3">
      <Link to={`/resumo/${s.id}`} className="text-sm font-semibold text-navy underline-offset-2 hover:underline">{s.title}</Link>
      <Line read={s.read} sections={s.sections} s={s.sum} />
      {s.blocks.length > 0 && <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {s.blocks.map((b) => (
          <li key={b.n} className="min-w-0"><Link to={`/resumo/${s.id}?s=${b.firstSection}`} className="flex min-h-[40px] w-full min-w-0 items-center gap-2 rounded-lg border border-line bg-card px-2 py-1 text-sm">
            <b className="w-16 shrink-0 whitespace-nowrap">Bloco {b.n}</b><BlockBadge perf={b.perf} />
            <span className="min-w-0 flex-1 truncate text-xs text-muted">{b.firstTitle}</span>
          </Link></li>
        ))}
      </ul>}
      {weak.length > 0 && <p className="mt-2 text-xs text-muted">Para refazer: blocos {weak.map((b) => b.n).join(', ')} (cada teste leva até {MAX_SESSION} cartões).</p>}
    </div>
  )
}
