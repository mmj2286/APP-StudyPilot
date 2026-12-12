import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, Dumbbell, Search, SquareDashedText, TriangleAlert } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { createClozeCard, getNorm, provisionsOf, validatePending } from '../../data/legis'
import { listCards } from '../../data/cards'
import { byId, clozeFrom, depthOf, fullLabel, groupsOf, isHeading, pendingDiffs, tokenize, type TNorm, type TProvision } from '../../domain/legis'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Uma norma: árvore recolhível por capítulo, busca, nova versão pendente e criação de lacuna no texto oficial. */
export function NormPage() {
  const { id = '' } = useParams()
  const data = useLiveQuery(async () => {
    const [norm, ps, cards] = await Promise.all([getNorm(id), provisionsOf(id), listCards()])
    const perProv = new Map<string, number>()
    for (const c of cards) if (c.provisionId) perProv.set(c.provisionId, (perProv.get(c.provisionId) ?? 0) + 1)
    return { norm, ps, perProv }
  }, [id])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [sel, setSel] = useState<string | null>(null)
  const [cloze, setCloze] = useState<TProvision | null>(null)
  const [showDiff, setShowDiff] = useState(false)

  const map = useMemo(() => byId(data?.ps ?? []), [data])
  const groups = useMemo(() => groupsOf(data?.ps ?? []), [data])
  const hits = useMemo(() => {
    const t = fold(q.trim())
    if (t.length < 2 || !data) return null
    return data.ps.filter((p) => !isHeading(p) && (fold(p.text).includes(t) || fold(fullLabel(p, map)).includes(t))).slice(0, 80)
  }, [q, data, map])

  if (!data) return <Page title="Legislação" purpose="Carregando…" />
  if (!data.norm) return <Page title="Norma não encontrada" purpose="Ela pode ter sido removida."><Link to="/legislacao" className="text-navy underline">Voltar para Legislação</Link></Page>
  const norm = data.norm
  const diffs = norm.status === 'pendente' ? pendingDiffs(data.ps) : []

  const row = (p: TProvision, flat = false) => (
    <ProvRow key={p.id} p={p} map={map} flat={flat} selected={sel === p.id} cards={data.perProv.get(p.id) ?? 0}
      onSelect={() => setSel(sel === p.id ? null : p.id)} onCloze={() => setCloze(p)} />
  )

  return (
    <Page title={norm.title} purpose="Leia o texto oficial vigente; toque num dispositivo para criar um cartão de lacuna.">
      <Link to={`/legislacao/treino?norma=${encodeURIComponent(norm.id)}`} className={`${btnPrimary} mb-3`}><Dumbbell size={20} aria-hidden /> Treinar esta norma</Link>
      <p className="mb-3 text-xs text-muted">{norm.itemCode} · {norm.versionLabel} · fonte: {norm.sourceFile.split('/').pop()}</p>

      {norm.status === 'pendente' && (
        <Card className="mb-4 border-amber/50 bg-amber/10 p-4">
          <p className="flex items-start gap-2 text-sm font-medium"><TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber" aria-hidden />
            Nova versão pendente ({norm.pendingVersionLabel ?? 'sem rótulo'}): {diffs.length} {diffs.length === 1 ? 'dispositivo mudou' : 'dispositivos mudaram'}. O texto abaixo continua o anterior até você validar.</p>
          <button type="button" onClick={() => setShowDiff(!showDiff)} className={`${btnSecondary} mt-3`}>{showDiff ? 'Ocultar comparação' : 'Comparar anterior × nova'}</button>
          {showDiff && (
            <ul className="mt-3 grid gap-2">
              {diffs.map((d) => (
                <li key={d.provision.id} className="rounded-lg border border-line bg-card p-3 text-sm">
                  <p className="font-semibold">{d.where} · {d.change}</p>
                  {d.before && <p className="mt-1 whitespace-pre-line text-bad line-through decoration-bad/40">{d.before}</p>}
                  {d.after && <p className="mt-1 whitespace-pre-line text-ok">{d.after}</p>}
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => validatePending(norm.id)} className={`${btnPrimary} mt-3`}>Validar nova versão</button>
        </Card>
      )}

      <label className="relative mb-4 block">
        <span className="sr-only">Buscar no texto</span>
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: prazo, cancelamento, Art. 15…" className={`${field} mt-0 pl-9 text-base`} />
      </label>

      {hits ? (
        <>
          <p className="mb-2 text-xs text-muted">{hits.length === 80 ? '80+ resultados' : `${hits.length} ${hits.length === 1 ? 'resultado' : 'resultados'}`}</p>
          <ul className="grid gap-2">{hits.map((p) => row(p, true))}</ul>
        </>
      ) : (
        <ul className="grid gap-2">
          {groups.map((g) => {
            const isOpen = open.has(g.id) || groups.length === 1
            const n = g.items.filter((p) => p.type === 'artigo' || (p.type === 'item' && /^\d+\.\d+$/.test(p.label))).length
            return (
              <li key={g.id}>
                <Card className="p-0">
                  <button type="button" aria-expanded={isOpen} onClick={() => { const s = new Set(open); if (isOpen) s.delete(g.id); else s.add(g.id); setOpen(s) }}
                    className="flex min-h-[52px] w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{g.title}</span>{n > 0 && <span className="block text-xs text-muted">{n} {norm.kind === 'normam' ? (n === 1 ? 'item' : 'itens') : (n === 1 ? 'artigo' : 'artigos')}</span>}</span>
                    <ChevronDown size={18} className={`shrink-0 text-muted transition ${isOpen ? 'rotate-180' : ''}`} aria-hidden />
                  </button>
                  {isOpen && <ul className="grid gap-1 border-t border-line px-2 py-2">{g.items.map((p) => row(p))}</ul>}
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {cloze && <ClozeSheet norm={norm} p={cloze} map={map} onClose={() => setCloze(null)} />}
    </Page>
  )
}

function ProvRow({ p, map, flat, selected, cards, onSelect, onCloze }: { p: TProvision; map: Map<string, TProvision>; flat: boolean; selected: boolean; cards: number; onSelect: () => void; onCloze: () => void }) {
  if (isHeading(p)) return <li className="px-2 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">{[p.label, p.heading].filter(Boolean).join(' – ')}</li>
  const depth = flat ? 0 : depthOf(p, map)
  const label = flat ? fullLabel(p, map) : p.label
  const pending = p.pendingChange
  return (
    <li style={{ paddingLeft: `${Math.min(depth, 4) * 0.75}rem` }}>
      <div className={`rounded-xl px-2 py-2 ${selected ? 'bg-navy/5 ring-1 ring-navy/20' : ''}`}>
        <button type="button" onClick={onSelect} aria-expanded={selected} className="block w-full text-left">
          <span className={`whitespace-pre-line text-[0.95rem] leading-relaxed ${p.revoked ? 'text-muted' : ''}`}>
            <b className="font-semibold text-navy">{label}</b>{p.heading && p.type === 'item' ? <b className="font-semibold"> {p.heading}</b> : null}{p.text ? ' ' : ''}{p.text || (pending === 'novo' ? <i className="text-muted">(novo — aguardando validação)</i> : null)}
          </span>
          {(p.note || pending || cards > 0) && (
            <span className="mt-0.5 block text-xs text-muted">
              {[p.note, pending ? `nova versão: ${pending}` : '', cards > 0 ? `${cards} ${cards === 1 ? 'cartão' : 'cartões'}` : ''].filter(Boolean).join(' · ')}
            </span>
          )}
        </button>
        {selected && !p.revoked && p.text && (
          <button type="button" onClick={onCloze} className="mt-2 flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-semibold text-navy">
            <SquareDashedText size={18} aria-hidden /> Criar cartão de lacuna
          </button>
        )}
      </div>
    </li>
  )
}

function ClozeSheet({ norm, p, map, onClose }: { norm: TNorm; p: TProvision; map: Map<string, TProvision>; onClose: () => void }) {
  const toks = useMemo(() => tokenize(p.text), [p.text])
  const [hidden, setHidden] = useState<Set<number>>(new Set())
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const text = clozeFrom(p.text, hidden)
  const toggle = (i: number) => { const s = new Set(hidden); if (s.has(i)) s.delete(i); else s.add(i); setHidden(s); setDone(false) }
  return (
    <Sheet title={`Lacuna — ${fullLabel(p, map)}`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Toque nas palavras que você quer esconder (prazos, números, quem faz o quê). Palavras vizinhas viram uma lacuna só.</p>
      <p className="mb-4 rounded-xl border border-line bg-card p-3 text-[1rem] leading-[2.1]">
        {toks.map((t, i) => t.word
          ? <button key={i} type="button" onClick={() => toggle(i)} aria-pressed={hidden.has(i)}
              className={`rounded px-0.5 ${hidden.has(i) ? 'bg-navy font-semibold text-paper' : 'underline decoration-line decoration-dotted underline-offset-4'}`}>{t.t}</button>
          : <span key={i}>{t.t}</span>)}
      </p>
      {hidden.size > 0 && <p className="mb-3 text-sm"><b>Frente: </b>{text.replace(/\{\{(.+?)\}\}/g, '[…]')}</p>}
      {err && <p className="mb-2 text-sm text-bad">{err}</p>}
      {done
        ? <p className="mb-2 text-sm font-medium text-ok">Cartão criado — ele entra nas suas revisões como novo.</p>
        : <button type="button" disabled={!hidden.size} className={btnPrimary}
            onClick={async () => { try { await createClozeCard(norm, p, map, text); setDone(true); setHidden(new Set()); setErr('') } catch (e) { setErr((e as Error).message) } }}>Salvar cartão</button>}
      <button type="button" onClick={onClose} className={`${btnSecondary} mt-2`}>Fechar</button>
    </Sheet>
  )
}
