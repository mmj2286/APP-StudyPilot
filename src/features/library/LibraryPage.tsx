import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import { Archive, ArchiveRestore, BarChart3, BookOpen, ChevronRight, FileText, Pencil, Plus, Search } from 'lucide-react'
import { readingProgress, type ItemProgress } from '../../data/readingProgress'
import { masteryAll } from '../../data/mastery'
import { DIMS, DIM_LABEL, STATUS_LABEL } from '../../domain/dimensions'
import { LEVEL_LABEL } from '../../domain/mastery'
import { readCounts, searchSummaries, summariesForItem } from '../../data/summaries'
import { OpenOriginal } from '../reader/OpenOriginal'
import { useDebounced } from '../../lib/useDebounced'
import { Card, Page } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { addBibItem, archiveBibItem, coverage, listBibItems, listDisciplines, needsMaterial, saveBibItem, type TBib } from '../../data/library'
import { usePlan } from '../plan/usePlan'
import { fmtDate } from '../../lib/dates'
import { EmptyData } from '../plan/EmptyData'

type Filter = 'todos' | 'sem_resumo' | 'a_obter' | 'arquivados'
const FILTERS: [Filter, string][] = [['todos', 'Todos'], ['sem_resumo', 'Sem resumo'], ['a_obter', 'A obter'], ['arquivados', 'Arquivados']]
const PRIORITIES = ['Alta', 'Média', 'Baixa']

export function LibraryPage() {
  const items = useLiveQuery(listBibItems, [])
  const discs = useLiveQuery(listDisciplines, []) ?? []
  const [filter, setFilter] = useState<Filter>('todos')
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const openCode = params.get('item')
  const open = openCode ? (items ?? []).find((i) => i.itemCode === openCode) ?? null : null
  const setOpen = (i: TBib | null) => setParams(i ? { item: i.itemCode } : {}, { replace: true })
  const prog = useLiveQuery(() => readingProgress(), [])
  const [adding, setAdding] = useState(false)

  const cov = useMemo(() => coverage(items ?? []), [items])
  const dq = useDebounced(q, 250)
  const hits = useLiveQuery(() => searchSummaries(dq), [dq]) ?? []
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (items ?? []).filter((i) => {
      if (filter === 'arquivados' ? !i.deletedAt : i.deletedAt) return false
      if (filter === 'sem_resumo' && i.summaryFiles.length) return false
      if (filter === 'a_obter' && !needsMaterial(i)) return false
      return !term || `${i.itemCode} ${i.title} ${i.chaptersRequired ?? ''}`.toLowerCase().includes(term)
    })
  }, [items, filter, q])

  const add = (
    <button type="button" onClick={() => setAdding(true)} className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-sm font-semibold text-paper">
      <Plus size={18} aria-hidden /> Incluir
    </button>
  )

  return (
    <Page title="Biblioteca" purpose="Os itens da bibliografia, com o material de cada um. Toque num item para editar." action={items?.length ? add : undefined}>
      {items === undefined ? null : items.length === 0 ? <EmptyData what="a bibliografia" /> : (
        <>
          <div className="mb-4 grid grid-cols-3 gap-2 text-center">
            <Stat n={cov.total} label="itens" />
            <Stat n={cov.withSummary} label="com resumo" />
            <Stat n={cov.toObtain} label="a obter" tone={cov.toObtain ? 'warn' : undefined} />
          </div>

          <label className="relative mb-3 block">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar item ou assunto nos resumos" aria-label="Buscar"
              className="min-h-[44px] w-full rounded-xl border border-line bg-card pl-10 pr-3 text-[0.95rem]" />
          </label>
          <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1" role="tablist">
            {FILTERS.map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}
                className={`min-h-[40px] shrink-0 rounded-full px-4 text-sm font-medium ${filter === k ? 'bg-navy text-paper' : 'border border-line bg-card text-ink'}`}>
                {label}{k === 'arquivados' && cov.archived ? ` (${cov.archived})` : ''}
              </button>
            ))}
          </div>

          {discs.map((d) => {
            const list = shown.filter((i) => i.disciplineCode === d.code)
            if (!list.length) return null
            return (
              <section key={d.id} className="mb-5">
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{d.name}</h2>
                <Card className="p-0">
                  <ul className="divide-y divide-line">
                    {list.map((i) => (
                      <li key={i.id}>
                        <button type="button" onClick={() => setOpen(i)} className="flex w-full items-start gap-3 px-4 py-3 text-left">
                                                    <span className="min-w-0 flex-1">
                            <span className="block text-[0.95rem] leading-snug">{i.title}</span>
                            {i.chaptersRequired && <span className="mt-0.5 block truncate text-xs text-muted">{i.chaptersRequired}</span>}
                            <span className="mt-1 flex flex-wrap gap-1.5">
                              {i.priority && <Badge tone={i.priority === 'Alta' ? 'warn' : undefined}>{i.priority}</Badge>}
                              {i.summaryFiles.length > 0 ? <Badge tone="ok"><FileText size={12} aria-hidden /> resumo</Badge> : <Badge tone="bad">sem resumo</Badge>}
                              {needsMaterial(i) && <Badge tone="warn">a obter</Badge>}
                              {prog?.byItem.get(i.itemCode) && <ProgBadge p={prog.byItem.get(i.itemCode)!} />}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              </section>
            )
          })}
          {!shown.length && <p className="text-center text-sm text-muted">Nenhum item com esse filtro.</p>}
          {hits.length > 0 && (
            <section className="mb-5 mt-6">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Nos resumos ({hits.length}{hits.length >= 40 ? '+' : ''})</h2>
              <Card className="p-0">
                <ul className="divide-y divide-line">
                  {hits.map((h) => (
                    <li key={h.summaryId + h.sectionId}>
                      <Link to={`/resumo/${h.summaryId}?s=${h.sectionId}&q=${encodeURIComponent(dq.trim())}`} className="block px-4 py-3">
                        <span className="block text-xs font-medium text-navy">{h.summaryTitle}</span>
                        <span className="block text-[0.92rem] font-medium">{h.sectionTitle}</span>
                        <span className="mt-0.5 block text-xs text-muted">{h.snippet}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          )}
        </>
      )}
      {open && <ItemSheet item={open} onClose={() => setOpen(null)} />}
      {adding && <AddSheet discs={discs.map((d) => ({ code: d.code, name: d.name }))} onClose={() => setAdding(false)} />}
    </Page>
  )
}

function Stat({ n, label, tone }: { n: number; label: string; tone?: 'warn' }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-2 py-3">
      <p className={`text-2xl font-semibold ${tone === 'warn' ? 'text-warn' : 'text-navy'}`}>{n}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}

export function Badge({ children, tone }: { children: React.ReactNode; tone?: 'ok' | 'warn' | 'bad' }) {
  const c = tone === 'ok' ? 'bg-ok/10 text-ok' : tone === 'warn' ? 'bg-warn/10 text-warn' : tone === 'bad' ? 'bg-bad/10 text-bad' : 'bg-navy-soft text-navy'
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.72rem] font-medium ${c}`}>{children}</span>
}

function ProgBadge({ p }: { p: ItemProgress }) {
  if (!p.read && !p.sum.tested) return null
  return <Badge tone={p.sum.fraco ? 'warn' : p.sum.blocks && p.sum.ok === p.sum.blocks ? 'ok' : undefined}>{p.read}/{p.sections} seções · {p.sum.ok}/{p.sum.blocks} blocos ok</Badge>
}

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`)

/** Desempenho do item no modal: leitura, blocos testados e as 3 dimensões do domínio. */
function ItemPerf({ itemCode }: { itemCode: string }) {
  const prog = useLiveQuery(() => readingProgress(), [])
  const mastery = useLiveQuery(() => masteryAll(), [])
  const p = prog?.byItem.get(itemCode)
  const m = mastery?.byItem.get(itemCode)
  const d = mastery?.dims.get(itemCode)
  if (!prog || !mastery) return <Card className="mb-4 p-4 text-sm text-muted">Carregando desempenho…</Card>
  return (
    <Card className="mb-4 p-4">
      <p className="mb-2 flex items-center gap-2 font-semibold"><BarChart3 size={18} className="text-navy" aria-hidden /> Desempenho</p>
      {p ? <div className="grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-xl bg-paper p-2"><b className="block text-lg">{p.read}/{p.sections}</b><span className="text-xs text-muted">seções lidas</span></div>
        <div className="rounded-xl bg-paper p-2"><b className="block text-lg">{p.sum.tested}/{p.sum.blocks}</b><span className="text-xs text-muted">blocos testados</span></div>
        <div className="rounded-xl bg-paper p-2"><b className="block text-lg">{pct(p.sum.acc)}</b><span className="text-xs text-muted">acerto (último teste)</span></div>
      </div> : <p className="text-sm text-muted">Sem resumo com cartões para testar.</p>}
      {p && p.sum.blocks > 0 && <p className="mt-2 text-xs text-muted">Blocos: {p.sum.ok} ok · {p.sum.regular} regular · {p.sum.fraco} fraco{p.sum.fraco === 1 ? '' : 's'} · {p.sum.refazer} refazer · {p.sum.nao_testado} não testado{p.sum.nao_testado === 1 ? '' : 's'}</p>}
      {m && <p className="mt-2 text-sm"><span className="text-muted">Domínio do item:</span> <b>{LEVEL_LABEL[m.level]}</b>{d && <span className="text-muted"> · {DIMS.map((k) => `${DIM_LABEL[k]} ${STATUS_LABEL[d.dims[k].status]}`).join(' · ')}</span>}</p>}
      <Link to={`/progresso/leitura?item=${encodeURIComponent(itemCode)}`} className="mt-3 flex min-h-[44px] items-center justify-between rounded-xl border border-line px-3 text-sm font-semibold text-navy">Ver métricas de cartões e blocos <ChevronRight size={16} aria-hidden /></Link>
    </Card>
  )
}

function ItemSheet({ item, onClose }: { item: TBib; onClose: () => void }) {
  const [f, setF] = useState({
    title: item.title, chaptersRequired: item.chaptersRequired ?? '', priority: item.priority ?? '',
    materialStatus: item.materialStatus ?? '', howToGet: item.howToGet ?? '', action: item.action ?? '', notes: item.notes ?? '',
  })
  const { schedule, items: planItems, originalStart } = usePlan()
  const planItem = planItems?.find((p) => p.itemCode === item.itemCode && !p.deletedAt)
  const entry = planItem && schedule?.entries.find((e) => e.item.id === planItem.id)
  const orig = originalStart.get(item.itemCode)
  const sums = useLiveQuery(() => summariesForItem(item.itemCode), [item.itemCode]) ?? []
  const counts = useLiveQuery(readCounts, []) ?? new Map<string, number>()
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })

  async function save() {
    if (!f.title.trim()) return
    const opt = (v: string) => v.trim() || undefined
    await saveBibItem(item.id, { title: f.title.trim(), chaptersRequired: opt(f.chaptersRequired), priority: opt(f.priority), materialStatus: opt(f.materialStatus), howToGet: opt(f.howToGet), action: opt(f.action), notes: opt(f.notes) })
    onClose()
  }
  async function toggleArchive() {
    await archiveBibItem(item.id, !item.deletedAt)
    onClose()
  }

  return (
    <Sheet wide title={item.title} onClose={onClose}>
      <button type="button" onClick={onClose} className="-mt-2 mb-3 inline-flex min-h-[40px] items-center gap-1 text-sm font-medium text-navy md:hidden">‹ Voltar à biblioteca</button>
      <div className="md:grid md:grid-cols-2 md:gap-6">
      <div>
      <Card className="mb-4 space-y-1 p-4 text-sm">
        <p><span className="text-muted">No plano atual:</span> {entry ? `${fmtDate(entry.start, true)} → ${fmtDate(entry.end, true)} (${fmtH(entry.minutes)})` : 'fora do plano'}</p>
        {orig && <p><span className="text-muted">Na planilha original:</span> semana de {fmtDate(orig, true)}</p>}
      </Card>
      {sums.length > 0 && (
        <div className="mb-4 space-y-2">
          {sums.map((s) => (
            <Link key={s.id} to={`/resumo/${s.id}`} className="flex min-h-[52px] items-center gap-3 rounded-xl bg-navy px-4 py-2 text-paper">
              <BookOpen size={20} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1"><span className="block truncate text-[0.95rem] font-semibold">Ler resumo</span><span className="block truncate text-xs opacity-80">{s.title}</span></span>
              <span className="shrink-0 text-xs opacity-90">{counts.get(s.id) ?? 0}/{s.sections.length}</span>
            </Link>
          ))}
        </div>
      )}
      {(item.bookFiles.length > 0 || item.bookFile) && <div className="mb-4"><OpenOriginal files={item.bookFiles.length ? item.bookFiles : [item.bookFile!]} /></div>}
      </div>
      <div>
      <ItemPerf itemCode={item.itemCode} />
      {item.chaptersRequired && <p className="mb-3 text-sm"><span className="text-muted">Cobrado:</span> {item.chaptersRequired}</p>}
      <details className="rounded-2xl border border-line bg-card p-4">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-navy"><Pencil size={16} aria-hidden /> Editar dados do item</summary>
      <div className="mt-3">
      <label className="block text-sm font-medium">Obra / referência<input className={field} value={f.title} onChange={set('title')} /></label>
      <label className="mt-3 block text-sm font-medium">Capítulos / itens cobrados<textarea rows={2} className={field} value={f.chaptersRequired} onChange={set('chaptersRequired')} /></label>
      <label className="mt-3 block text-sm font-medium">Prioridade
        <select className={field} value={f.priority} onChange={set('priority')}>
          <option value="">—</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>
      </label>
      <label className="mt-3 block text-sm font-medium">Situação do material<input className={field} value={f.materialStatus} onChange={set('materialStatus')} placeholder="Ex.: ● OK · arquivo atual" /></label>
      <label className="mt-3 block text-sm font-medium">Como obter<input className={field} value={f.howToGet} onChange={set('howToGet')} /></label>
      <label className="mt-3 block text-sm font-medium">Próxima ação<input className={field} value={f.action} onChange={set('action')} /></label>
      <label className="mt-3 block text-sm font-medium">Observações<textarea rows={3} className={field} value={f.notes} onChange={set('notes')} /></label>
      <button type="button" onClick={save} disabled={!f.title.trim()} className={`${btnPrimary} mt-5`}>Salvar</button>
      <button type="button" onClick={toggleArchive} className={`${btnSecondary} mt-2`}>
        {item.deletedAt ? <><ArchiveRestore size={18} aria-hidden /> Restaurar item</> : <><Archive size={18} aria-hidden /> Arquivar item</>}
      </button>
      <p className="mt-2 text-center text-xs text-muted">Arquivar tira o item das listas, sem apagar. Dá para restaurar em "Arquivados".</p>
      </div>
      </details>
      </div>
      </div>
    </Sheet>
  )
}

function AddSheet({ discs, onClose }: { discs: { code: string; name: string }[]; onClose: () => void }) {
  const [disc, setDisc] = useState(discs[0]?.code ?? 'I')
  const [title, setTitle] = useState('')
  const [chapters, setChapters] = useState('')
  const [priority, setPriority] = useState('Média')
  async function save() {
    if (!title.trim()) return
    await addBibItem({ disciplineCode: disc, title, chaptersRequired: chapters, priority })
    onClose()
  }
  return (
    <Sheet title="Incluir item na bibliografia" onClose={onClose}>
      <label className="block text-sm font-medium">Matéria
        <select className={field} value={disc} onChange={(e) => setDisc(e.target.value)}>{discs.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}</select>
      </label>
      <label className="mt-3 block text-sm font-medium">Obra / referência<input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: AUTOR – Título, edição" /></label>
      <label className="mt-3 block text-sm font-medium">Capítulos / itens cobrados<input className={field} value={chapters} onChange={(e) => setChapters(e.target.value)} /></label>
      <label className="mt-3 block text-sm font-medium">Prioridade<select className={field} value={priority} onChange={(e) => setPriority(e.target.value)}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
      <button type="button" onClick={save} disabled={!title.trim()} className={`${btnPrimary} mt-5`}>Incluir</button>
      <p className="mt-2 text-center text-xs text-muted">O código é criado na sequência da matéria. Para estudar o item, inclua-o também no Plano.</p>
    </Sheet>
  )
}

export const fmtH = (min: number) => {
  const h = Math.round((min / 60) * 10) / 10
  return `${String(h).replace('.', ',')} h`
}
