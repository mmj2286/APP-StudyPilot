import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Eye, EyeOff, Layers } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary } from '../../ui/Sheet'
import { diagramCardIds, listDiagrams } from '../../data/contents'
import { useNames } from '../../data/names'
import { DiagramSvg } from './DiagramFigure'

/** RF-18: desenhos com partes numeradas para identificar e memorizar. */
export function DiagramsPage() {
  const list = useLiveQuery(listDiagrams, [])
  if (!list) return <Page title="Desenhos" purpose="Carregando…" />
  return (
    <Page wide title="Identificar partes em desenhos" purpose="Desenhos numerados de casco, estrutura, âncora, fundeio, popa e marcas: nomeie cada parte de memória.">
      <p className="mb-3 text-xs text-muted">Por que funciona: localizar a parte no desenho e lembrar o nome sem vê-lo junta imagem e palavra (dupla codificação) e treina a recuperação; cada parte vira um cartão agendado pelo FSRS.</p>
      {!list.length
        ? <Card><p className="text-sm text-muted">Os desenhos ainda não chegaram a este aparelho. Sincronize em Ajustes.</p></Card>
        : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => (
            <Link key={e.id} to={`/ferramentas/desenhos/${e.id}`} className="block rounded-2xl border border-line bg-card p-3">
              <DiagramSvg entry={e} mode={{ kind: 'todos' }} />
              <span className="mt-2 flex items-center justify-between gap-2"><span className="font-medium">{e.title}</span><ChevronRight size={16} className="text-muted" aria-hidden /></span>
              <span className="text-xs text-muted">{e.d.parts.length} partes</span>
            </Link>
          ))}
        </div>}
    </Page>
  )
}

export function DiagramDetailPage() {
  const { id } = useParams()
  return <DiagramDetail key={id} id={id} />
}

function DiagramDetail({ id }: { id?: string }) {
  const names = useNames()
  const list = useLiveQuery(listDiagrams, [])
  const cardIds = useLiveQuery(() => (id ? diagramCardIds(id) : []), [id])
  const [open, setOpen] = useState<Set<number>>(new Set())
  const [all, setAll] = useState(false)
  const [hl, setHl] = useState<number | undefined>()
  const e = list?.find((x) => x.id === id)
  if (!list) return <Page title="Desenhos" purpose="Carregando…" />
  if (!e) return <Page title="Desenhos" purpose="Desenho não encontrado."><Link to="/ferramentas/desenhos" className={btnSecondary}>Voltar</Link></Page>
  const toggle = (n: number) => { setHl(n); setOpen((s) => { const x = new Set(s); if (x.has(n)) x.delete(n); else x.add(n); return x }) }
  return (
    <Page wide title={e.title} purpose={e.d.intro}>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div>
          <DiagramSvg entry={e} mode={{ kind: 'todos' }} names={all} highlight={hl} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setAll(!all)} className={btnSecondary}>{all ? <><EyeOff size={18} aria-hidden /> Esconder nomes</> : <><Eye size={18} aria-hidden /> Mostrar nomes</>}</button>
            <Link to={cardIds?.length ? `/estudar/sessao?cartoes=${cardIds.join(',')}&titulo=${encodeURIComponent(e.title)}` : '#'} aria-disabled={!cardIds?.length} className={`${btnPrimary} ${cardIds?.length ? '' : 'pointer-events-none opacity-50'}`}><Layers size={18} aria-hidden /> Treinar ({cardIds?.length ?? 0})</Link>
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm text-muted">Tente lembrar o nome de cada número e toque para conferir.</p>
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {e.d.parts.map((p) => {
                const shown = all || open.has(p.n)
                return (
                  <li key={p.n}>
                    <button type="button" aria-expanded={shown} onClick={() => toggle(p.n)} className="flex min-h-[52px] w-full items-start gap-3 px-4 py-2 text-left">
                      <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-paper ${hl === p.n ? 'bg-amber' : 'bg-navy'}`}>{p.n}</span>
                      <span className="min-w-0 flex-1">
                        {shown ? <><b>{p.name}</b><span className="block text-sm text-muted">{p.explain}</span>{p.memo && <span className="mt-1 block rounded bg-amber/10 px-2 py-1 text-xs">{p.memo}</span>}</> : <span className="text-muted">toque para ver</span>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>
          <p className="mt-3 text-xs text-muted">Fonte: {names.item(e.itemCode)} — {e.locator}. Desenho próprio, fora de escala.</p>
        </div>
      </div>
    </Page>
  )
}
