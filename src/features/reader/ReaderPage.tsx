import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Check, ChevronDown, ChevronUp, FileText, Highlighter, ListTree, NotebookPen, Search, Trash2, X } from 'lucide-react'
import { Page } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { addHighlight, addNote, getAssets, getSummary, notesFor, removeNote, saveReadingPos, setSectionRead, type TAsset, type TNote } from '../../data/summaries'
import { syncNow } from '../../sync/controller'
import { db } from '../../data/db'
import { sanitizeSummary } from '../../lib/sanitize'
import { markText } from '../../lib/marks'
import { OpenOriginal } from './OpenOriginal'
import { CardEditor } from '../study/CardEditor'
import { listCards, type TCard } from '../../data/cards'
import { Layers } from 'lucide-react'
import type { TBib } from '../../data/library'
import { useNames } from '../../data/names'
import { currentPos, loadPos, savePos, scrollToPos, type ReadingPos } from '../../lib/readingPos'
import { BLOCK_LABEL, BLOCK_TARGET, MAX_SESSION, blockPerf, groupSections, pendingCards, sumBlocks, type BLog, type BlockPerf, type BlockSize, type RBlock } from '../../domain/readingBlocks'
import { loadBlockSize as loadSize, saveBlockSize } from '../../lib/blockSize'
import { BlockBadge } from './BlockBadge'
const sessionLink = (ids: string[], title: string) => `/estudar/sessao?cartoes=${ids.slice(0, MAX_SESSION).join(',')}&titulo=${encodeURIComponent(title)}`

export function ReaderPage() {
  const names = useNames()
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const summary = useLiveQuery(async () => (await getSummary(id)) ?? null, [id])
  const assets = useLiveQuery(() => (summary ? getAssets(summary.assetIds) : Promise.resolve(new Map<string, TAsset>())), [summary?.id, summary?.updatedAt])
  const notesLoaded = useLiveQuery(() => notesFor(id), [id])
  const notes = useMemo(() => notesLoaded ?? [], [notesLoaded])
  const items = useLiveQuery(async () => (summary ? ((await db.bibItems.where('itemCode').anyOf(summary.itemCodes.length ? summary.itemCodes : [summary.itemCode]).toArray()) as TBib[]) : []), [summary?.id])
  const [toc, setToc] = useState(false)
  const [searchOpen, setSearchOpen] = useState(!!params.get('q'))
  const [term, setTerm] = useState(params.get('q') ?? '')
  const [hits, setHits] = useState<HTMLElement[]>([])
  const [cur, setCur] = useState(0)
  const [sel, setSel] = useState<{ sectionId: string; text: string } | null>(null)
  const [removing, setRemoving] = useState<TNote | null>(null)
  const [newCard, setNewCard] = useState<{ sectionId: string; text: string } | null>(null)
  const cards = useLiveQuery(async () => (await listCards()).filter((c) => c.summarySectionId?.startsWith(id + '#')), [id]) ?? []
  const cardsBySection = useMemo(() => {
    const m = new Map<string, TCard[]>()
    for (const c of cards) {
      const s = c.summarySectionId!.split('#')[1]!
      m.set(s, [...(m.get(s) ?? []), c])
    }
    return m
  }, [cards])
  const container = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<BlockSize>(loadSize)
  const okCards = useMemo(() => cards.filter((c) => c.validation === 'validado' && !c.suspended), [cards])
  const cardLogs = useLiveQuery(async () => {
    if (!okCards.length) return [] as BLog[]
    const logs = (await db.reviewLogs.where('cardId').anyOf(okCards.map((c) => c.id)).toArray()) as unknown as (BLog & { deletedAt?: string })[]
    return logs.filter((l) => !l.deletedAt)
  }, [okCards])
  const lastReview = useMemo(() => {
    if (!cardLogs) return undefined
    const m = new Map<string, string>()
    for (const l of cardLogs) if ((m.get(l.cardId) ?? '') < l.reviewedAt) m.set(l.cardId, l.reviewedAt)
    return m
  }, [cardLogs])

  const read = useMemo(() => new Set(notes.filter((n) => n.kind === 'lida').map((n) => n.sectionId)), [notes])
  const bySection = useMemo(() => {
    const m = new Map<string, TNote[]>()
    for (const n of notes) if (n.kind !== 'lida' && n.kind !== 'posicao' && n.sectionId) m.set(n.sectionId, [...(m.get(n.sectionId) ?? []), n])
    return m
  }, [notes])

  // posição sincronizada (outro aparelho) × posição local: vale a mais recente (TD-33)
  const synced = useMemo<ReadingPos | null>(() => {
    const n = notesLoaded?.find((x) => x.kind === 'posicao' && x.sectionId)
    return n ? { s: n.sectionId!, r: Number(n.text) || 0, at: n.updatedAt } : null
  }, [notesLoaded])
  const latest = (a: ReadingPos | null, b: ReadingPos | null) => (!a ? b : !b ? a : a.at >= b.at ? a : b)

  // abrir: seção pedida (busca global) ou o ponto onde a leitura parou, uma vez
  const jumped = useRef(false)
  const lastOwn = useRef<string>('') // momento da última posição gravada ou aplicada aqui
  const ownPos = useRef<ReadingPos | null>(null)
  const restoreTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  const [resumed, setResumed] = useState<{ pos: ReadingPos; other: boolean } | null>(null)
  const [elsewhere, setElsewhere] = useState<ReadingPos | null>(null)
  const [saved, setSaved] = useState<ReadingPos | null>(() => loadPos(id))
  const usable = (p: ReadingPos | null) => !!p && !!summary && summary.sections.some((x) => x.id === p.s) && !(p.s === summary.sections[0]?.id && p.r < 0.02)
  useEffect(() => {
    if (!summary || notesLoaded === undefined || jumped.current) return
    jumped.current = true
    const s = params.get('s')
    if (s) { requestAnimationFrame(() => document.getElementById(`sec-${s}`)?.scrollIntoView({ block: 'start' })); return }
    if (params.get('q')) return
    const local = loadPos(summary.id)
    const pos = latest(local, synced)
    lastOwn.current = pos?.at ?? ''
    ownPos.current = pos
    if (!pos || !usable(pos)) return
    // repete após imagens e destaques ajustarem a altura das seções
    const go = () => scrollToPos(pos)
    requestAnimationFrame(go)
    const t1 = setTimeout(go, 350)
    const t2 = setTimeout(go, 1200)
    restoreTimers.current = [t1, t2]
    setResumed({ pos, other: pos === synced && !(local && local.s === pos.s && Math.abs(local.r - pos.r) < 0.02) })
    setSaved(pos)
    return () => { clearTimeout(t1); clearTimeout(t2) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, notesLoaded, params])

  // posição mais nova chegando pela sincronização depois de abrir (leu no outro aparelho)
  useEffect(() => {
    if (!jumped.current || !synced || synced.at <= lastOwn.current || !usable(synced)) return
    const o = ownPos.current
    if (o && o.s === synced.s && Math.abs(o.r - synced.r) < 0.02) { lastOwn.current = synced.at; return }
    lastOwn.current = synced.at
    setElsewhere(synced)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [synced])

  // guardar a posição: neste aparelho a cada parada; na sincronização a cada 1 min, ao sair do resumo e ao trocar de app
  useEffect(() => {
    if (!summary) return
    let t: ReturnType<typeof setTimeout> | undefined
    let lastSynced = Date.now()
    let current: ReadingPos | null = null
    const read = () => {
      const els = [...(container.current?.querySelectorAll<HTMLElement>('section[id^="sec-"]') ?? [])]
      const p = currentPos(els)
      return p ? { ...p, at: new Date().toISOString() } : null
    }
    const persist = (pos: ReadingPos | null, push: boolean) => {
      if (!pos) return
      lastOwn.current = pos.at
      lastSynced = Date.now()
      void saveReadingPos(summary.id, pos.s, pos.r).then(() => { lastOwn.current = new Date().toISOString(); if (push) void syncNow() })
    }
    const save = () => {
      const pos = read()
      if (!pos) return
      current = pos
      ownPos.current = pos
      lastOwn.current = pos.at
      savePos(summary.id, pos)
      setSaved(pos)
      if (Date.now() - lastSynced > 60_000) persist(pos, false)
    }
    const onScroll = () => { clearTimeout(t); t = setTimeout(save, 400) }
    const onHide = () => { if (document.visibilityState === 'hidden') { save(); persist(current, true) } }
    const onPageHide = () => { save(); persist(current, true) }
    // só começa a gravar depois da restauração, para não apagar a posição antiga
    const start = setTimeout(() => { window.addEventListener('scroll', onScroll, { passive: true }); document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', onPageHide) }, 1500)
    return () => {
      clearTimeout(start); clearTimeout(t)
      window.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onPageHide)
      if (current) persist(current, true)
    }
  }, [summary?.id])
  useEffect(() => {
    if (!resumed) return
    const t = setTimeout(() => setResumed(null), 8000)
    return () => clearTimeout(t)
  }, [resumed])
  useEffect(() => {
    if (!elsewhere) return
    const t = setTimeout(() => setElsewhere(null), 30000)
    return () => clearTimeout(t)
  }, [elsewhere])

  // seleção de texto → botão "Destacar"
  useEffect(() => {
    const onSel = () => {
      const s = document.getSelection()
      const text = s?.toString().replace(/\s+/g, ' ').trim() ?? ''
      const node = s?.anchorNode
      const el = node ? (node.nodeType === 1 ? (node as Element) : node.parentElement) : null
      const body = el?.closest('[data-section]') as HTMLElement | null
      setSel(body && text.length >= 3 && text.length <= 600 ? { sectionId: body.dataset.section!, text } : null)
    }
    document.addEventListener('selectionchange', onSel)
    return () => document.removeEventListener('selectionchange', onSel)
  }, [])

  // resultados da busca no resumo
  const collectHits = useCallback(() => {
    const list = term.trim().length >= 2 ? [...(container.current?.querySelectorAll<HTMLElement>('mark.sr[data-first]') ?? [])] : []
    setHits(list)
    setCur(0)
  }, [term])
  useEffect(() => {
    const t = setTimeout(collectHits, 60)
    return () => clearTimeout(t)
  }, [collectHits, notes, summary])
  useEffect(() => {
    container.current?.querySelectorAll('mark.sr-cur').forEach((m) => m.classList.remove('sr-cur'))
    const h = hits[cur]
    if (h) {
      h.classList.add('sr-cur')
      h.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [hits, cur])

  if (summary === undefined) return <Page title="Resumo" purpose="Carregando…" />
  if (!summary || summary.deletedAt) {
    return (
      <Page title="Resumo não encontrado" purpose="Ele pode ter sido retirado ou ainda não chegou pela sincronização.">
        <Link to="/biblioteca" className={btnPrimary}>Voltar à Biblioteca</Link>
      </Page>
    )
  }

  // blocos de teste (RF-20): seções juntas até ~N cartões; pendentes = lidos e não testados
  const secOrder = new Map(summary.sections.map((x, i) => [x.id, i]))
  const blocks = groupSections(summary.sections.map((x) => ({ id: x.id, title: x.title, minutes: x.minutes, cards: (cardsBySection.get(x.id) ?? []).filter((c) => c.validation === 'validado' && !c.suspended).length })), BLOCK_TARGET[size])
  const blockOf = new Map<string, RBlock>()
  for (const b of blocks) for (const sid of b.sectionIds) blockOf.set(sid, b)
  const readAt = new Map(notes.filter((n) => n.kind === 'lida' && n.sectionId).map((n) => [n.sectionId!, n.updatedAt]))
  const orderedCards = okCards.map((c) => ({ id: c.id, sectionId: c.summarySectionId!.split('#')[1]! })).sort((a, b) => (secOrder.get(a.sectionId) ?? 0) - (secOrder.get(b.sectionId) ?? 0))
  const pending = lastReview ? pendingCards(orderedCards, readAt, lastReview) : []
  const pendingSet = new Set(pending)
  const cardPos = new Map(orderedCards.map((c) => [c.id, secOrder.get(c.sectionId) ?? 0]))
  const cardsOfBlock = (b: RBlock) => { const set = new Set(b.sectionIds); return orderedCards.filter((c) => set.has(c.sectionId)).map((c) => c.id) }
  const chooseSize = (v: BlockSize) => { setSize(v); saveBlockSize(v) }
  // desempenho de cada bloco (RF-21): última tentativa manda
  const now = new Date()
  const perfOf = new Map<number, BlockPerf>(blocks.map((b) => { const ids = new Set(cardsOfBlock(b)); return [b.n, blockPerf([...ids], (cardLogs ?? []).filter((l) => ids.has(l.cardId)), now)] }))
  const placar = sumBlocks(blocks.filter((b) => b.cards > 0).map((b) => ({ perf: perfOf.get(b.n)! })))

  const total = summary.sections.length
  const done = summary.sections.filter((s) => read.has(s.id)).length
  const firstUnread = summary.sections.find((s) => !read.has(s.id))
  const minutes = summary.sections.reduce((a, s) => a + s.minutes, 0)
  const files = items?.flatMap((i) => (i.bookFiles?.length ? i.bookFiles : i.bookFile ? [i.bookFile] : []))

  const onBodyClick = (e: React.MouseEvent) => {
    const m = (e.target as HTMLElement).closest('mark.hl-user') as HTMLElement | null
    if (m?.dataset.note) {
      const n = notes.find((x) => x.id === m.dataset.note)
      if (n) setRemoving(n)
    }
  }

  return (
    <Page
      back={{ to: `/biblioteca?item=${encodeURIComponent(summary.itemCode)}`, label: 'Biblioteca' }}
      title={summary.title}
      purpose="Leia uma seção, feche os olhos e tente lembrar o essencial; depois confira e marque como lida."
      action={
        saved || firstUnread ? (
          <button type="button" onClick={() => { if (!(saved && usable(saved) && scrollToPos(saved)) && firstUnread) document.getElementById(`sec-${firstUnread.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-sm font-semibold text-paper">
            <BookOpen size={18} aria-hidden /> {done || saved ? 'Continuar' : 'Começar'}
          </button>
        ) : undefined
      }
    >
      <p className="-mt-3 mb-3 text-sm text-muted">
        {[...new Set((summary.itemCodes.length ? summary.itemCodes : [summary.itemCode]).map((c) => names.discOf(c)))].join(', ')} · {total} seções · ~{minutes} min de leitura
      </p>

      <div className="sticky-under-bar sticky z-20 -mx-5 mb-4 border-b border-line bg-paper/95 px-5 py-2 backdrop-blur md:-mx-8 md:px-8">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden><div className="h-full bg-ok transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
            <p className="mt-1 text-xs text-muted">{done} de {total} seções lidas · blocos: {placar.ok} ok{placar.regular ? ` · ${placar.regular} regular` : ''}{placar.fraco ? ` · ${placar.fraco} fraco${placar.fraco > 1 ? 's' : ''}` : ''}{placar.refazer ? ` · ${placar.refazer} refazer` : ''} · {placar.nao_testado} não testado{placar.nao_testado === 1 ? '' : 's'}</p>
          </div>
          {pending.length > 0 && <Link to={sessionLink(pending, 'Lido e ainda não testado')} title="Cartões das seções lidas que você ainda não respondeu"
            className="flex h-11 shrink-0 items-center gap-1 rounded-xl bg-amber/15 px-3 text-sm font-semibold text-amber"><Layers size={17} aria-hidden /> {pending.length}</Link>}
          <button type="button" onClick={() => setToc(true)} className="flex h-11 items-center gap-1 rounded-xl border border-line bg-card px-3 text-sm font-medium"><ListTree size={18} aria-hidden /> Sumário</button>
          <button type="button" aria-label="Buscar no resumo" aria-pressed={searchOpen} onClick={() => setSearchOpen(!searchOpen)}
            className={`flex h-11 w-11 items-center justify-center rounded-xl border border-line ${searchOpen ? 'bg-navy text-paper' : 'bg-card'}`}><Search size={18} /></button>
        </div>
        {searchOpen && (
          <div className="mt-2 flex items-center gap-1.5">
            <input autoFocus type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar neste resumo" aria-label="Buscar neste resumo" className={`${field} mt-0 flex-1`} />
            <span className="w-14 shrink-0 text-center text-xs text-muted">{hits.length ? `${cur + 1}/${hits.length}` : term.trim().length >= 2 ? '0' : ''}</span>
            <button type="button" aria-label="Anterior" disabled={!hits.length} onClick={() => setCur((cur - 1 + hits.length) % hits.length)} className="flex h-11 w-10 items-center justify-center rounded-lg border border-line bg-card disabled:opacity-40"><ChevronUp size={18} /></button>
            <button type="button" aria-label="Próximo" disabled={!hits.length} onClick={() => setCur((cur + 1) % hits.length)} className="flex h-11 w-10 items-center justify-center rounded-lg border border-line bg-card disabled:opacity-40"><ChevronDown size={18} /></button>
          </div>
        )}
      </div>

      <details className="mb-4 rounded-2xl border border-line bg-card px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-navy">Como estudar este resumo (2 min)</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>Leia <b>uma seção</b> com atenção ao que está em <span className="font-semibold text-bad">vermelho</span>, <span className="font-semibold text-[#0070C0]">azul</span> e ★ (mudanças).</li>
          <li>Feche ou role a tela e <b>diga em voz alta</b> (ou escreva) o essencial: números, prazos, quem faz o quê.</li>
          <li>Confira o que esqueceu, <b>destaque</b> esse trecho (selecione o texto) e marque a seção como <b>lida</b>.</li>
        </ol>
        <p className="mt-2 text-xs text-muted">Lembrar sem olhar fixa muito mais do que reler. Os destaques viram cartões na próxima etapa.</p>
        <p className="mt-3 font-medium text-ink">Tamanho do bloco de teste</p>
        <p className="text-xs text-muted">As seções são agrupadas até juntar esse número de cartões. Se pular o teste de um bloco, os cartões ficam somados no botão laranja e no teste final.</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Tamanho do bloco de teste">
          {(['curto', 'medio', 'longo'] as BlockSize[]).map((v) => <button key={v} type="button" role="radio" aria-checked={size === v} onClick={() => chooseSize(v)}
            className={`min-h-[40px] rounded-lg px-1 text-xs font-semibold ${size === v ? 'bg-navy text-paper' : 'border border-line bg-paper'}`}>{BLOCK_LABEL[v]}</button>)}
        </div>
      </details>

      {files && files.length > 0 && <div className="mb-4"><OpenOriginal files={files} /></div>}

      <div ref={container} onClick={onBodyClick}>
        {summary.sections.map((s) => (
          <div key={s.id}>
            <SectionView summaryId={summary.id} section={s} assets={assets} notes={bySection.get(s.id) ?? []} isRead={read.has(s.id)} term={searchOpen ? term : ''} />
            <SectionDrafts summaryId={summary.id} sectionId={s.id} cards={cardsBySection.get(s.id) ?? []} />
            {(() => {
              const b = blockOf.get(s.id)
              if (!b || b.sectionIds[b.sectionIds.length - 1] !== s.id) return null
              const ids = cardsOfBlock(b)
              const allRead = b.sectionIds.every((x) => read.has(x))
              const left = ids.filter((x) => pendingSet.has(x)).length
              const start = secOrder.get(b.sectionIds[0]!) ?? 0
              const behind = pending.filter((x) => (cardPos.get(x) ?? 0) < start)
              return <BlockTest perf={perfOf.get(b.n)!} b={b} of={blocks.length} first={summary.sections[secOrder.get(b.sectionIds[0]!)!]!.title} ids={ids} allRead={allRead} left={left} behind={behind} />
            })()}
          </div>
        ))}
      </div>
      <FinalTest pending={pending} readAll={done === total} />

      {(elsewhere || resumed) && (() => {
        const p = elsewhere ?? resumed!.pos
        const title = summary.sections.find((x) => x.id === p.s)?.title
        const close = () => { setElsewhere(null); setResumed(null) }
        return (
          <div role="status" className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-40 md:top-[calc(var(--guided-h)+var(--settings-h)+64px)] flex justify-center px-5">
            <div className="flex max-w-xl items-center gap-2 rounded-full bg-navy py-1.5 pl-4 pr-1.5 text-sm text-paper shadow-lg">
              <span className="min-w-0 truncate">
                {elsewhere ? 'No outro aparelho você parou em: ' : resumed!.other ? 'Continuando de onde parou no outro aparelho: ' : 'Continuando onde você parou: '}<b>{title}</b>
              </span>
              {elsewhere
                ? <button type="button" onClick={() => { restoreTimers.current.forEach(clearTimeout); scrollToPos(elsewhere); ownPos.current = elsewhere; savePos(summary.id, elsewhere); setSaved(elsewhere); close() }} className="min-h-[36px] shrink-0 rounded-full bg-paper px-3 font-semibold text-navy">Ir para lá</button>
                : <button type="button" onClick={() => { restoreTimers.current.forEach(clearTimeout); window.scrollTo({ top: 0 }); close() }} className="min-h-[36px] shrink-0 rounded-full bg-paper/15 px-3 font-semibold">Ir ao início</button>}
              <button type="button" aria-label="Fechar aviso" onClick={close} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"><X size={16} /></button>
            </div>
          </div>
        )
      })()}

      {sel && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+72px)] z-40 flex justify-center px-5 md:bottom-6">
          <button type="button" onMouseDown={(e) => e.preventDefault()}
            onClick={async () => { await addHighlight(summary.id, sel.sectionId, sel.text); document.getSelection()?.removeAllRanges(); setSel(null) }}
            className="flex min-h-[48px] items-center gap-2 rounded-full bg-navy px-5 text-[0.95rem] font-semibold text-paper shadow-lg">
            <Highlighter size={18} aria-hidden /> Destacar trecho
          </button>
          <button type="button" onMouseDown={(e) => e.preventDefault()}
            onClick={() => { setNewCard(sel); document.getSelection()?.removeAllRanges(); setSel(null) }}
            className="ml-2 flex min-h-[48px] items-center gap-2 rounded-full border border-navy bg-paper px-5 text-[0.95rem] font-semibold text-navy shadow-lg">
            <Layers size={18} aria-hidden /> Criar cartão
          </button>
        </div>
      )}

      {toc && (
        <Sheet title="Sumário" onClose={() => setToc(false)}>
          <ul className="divide-y divide-line">
            {summary.sections.map((s) => (
              <li key={s.id}>
                {blockOf.get(s.id)?.sectionIds[0] === s.id && <p className="flex items-center gap-2 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">Bloco {blockOf.get(s.id)!.n} · {blockOf.get(s.id)!.cards} cartões {perfOf.get(blockOf.get(s.id)!.n) && <BlockBadge perf={perfOf.get(blockOf.get(s.id)!.n)!} />}</p>}
                <button type="button" onClick={() => { setToc(false); setTimeout(() => document.getElementById(`sec-${s.id}`)?.scrollIntoView({ block: 'start' }), 50) }}
                  className="flex min-h-[48px] w-full items-center gap-3 py-2 text-left">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${read.has(s.id) ? 'border-ok bg-ok text-white' : 'border-line'}`}>{read.has(s.id) && <Check size={14} />}</span>
                  <span className={`min-w-0 flex-1 text-[0.95rem] ${s.level > 1 ? 'pl-3 text-muted' : ''}`}>{s.title}</span>
                  <span className="shrink-0 text-xs text-muted">{s.minutes} min</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}

      {removing && (
        <Sheet title="Remover destaque?" onClose={() => setRemoving(null)}>
          <p className="rounded-xl bg-amber/10 p-3 text-sm">“{removing.highlight}”</p>
          <button type="button" onClick={() => { setNewCard({ sectionId: removing.sectionId ?? '', text: removing.highlight ?? '' }); setRemoving(null) }} className={`${btnPrimary} mt-4`}><Layers size={18} aria-hidden /> Criar cartão deste trecho</button>
          <button type="button" onClick={async () => { await removeNote(removing); setRemoving(null) }} className={`${btnSecondary} mt-2`}><Trash2 size={18} aria-hidden /> Remover destaque</button>
          <button type="button" onClick={() => setRemoving(null)} className="mt-2 min-h-[44px] w-full text-sm font-medium text-muted">Fechar</button>
        </Sheet>
      )}
      {newCard && (() => {
        const sec = summary.sections.find((x) => x.id === newCard.sectionId)
        return (
          <CardEditor title="Cartão a partir do trecho" onClose={() => setNewCard(null)}
            initial={{ type: 'cloze', front: newCard.text, itemCode: summary.itemCode, summarySectionId: `${summary.id}#${newCard.sectionId}`, origin: 'usuario',
              source: { itemCode: summary.itemCode, locator: `${summary.title} › ${sec?.title ?? ''}`.slice(0, 200), file: summary.sourceFile } }} />
        )
      })()}
    </Page>
  )
}

type Sec = { id: string; title: string; level: number; html: string; minutes: number }

const SectionView = memo(function SectionView({ summaryId, section, assets, notes, isRead, term }: { summaryId: string; section: Sec; assets?: Map<string, TAsset>; notes: TNote[]; isRead: boolean; term: string }) {
  const body = useRef<HTMLDivElement>(null)
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState('')
  const highlights = notes.filter((n) => n.kind === 'destaque')
  const userNotes = notes.filter((n) => n.kind === 'nota')
  const safe = useMemo(() => sanitizeSummary(section.html), [section.html])
  const hlKey = highlights.map((h) => h.id).join(',')

  useLayoutEffect(() => {
    const el = body.current
    if (!el) return
    el.innerHTML = safe
    el.querySelectorAll<HTMLImageElement>('img[data-asset]').forEach((img) => {
      const a = assets?.get(img.dataset.asset!)
      if (a) img.src = `data:${a.mime};base64,${a.data}`
      img.loading = 'lazy'
    })
    for (const h of highlights) {
      const marks = markText(el, h.highlight ?? '', 'hl-user')
      marks.forEach((m) => (m.dataset.note = h.id))
    }
    const t = term.trim()
    if (t.length >= 2) {
      const marks = markText(el, t, 'sr', { all: true, caseInsensitive: true })
      // marca o primeiro pedaço de cada ocorrência para a navegação
      let last: Node | null = null
      for (const m of marks) {
        if (!last || m.previousSibling !== last) m.dataset.first = '1'
        last = m
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safe, assets, hlKey, term])

  return (
    <section id={`sec-${section.id}`} className="mb-5 scroll-mt-28 border-b md:scroll-mt-44 border-line pb-4">
      <h2 className={`mb-2 font-semibold leading-snug text-navy ${section.level > 1 ? 'text-[1.02rem]' : 'text-[1.12rem]'}`}>{section.title}</h2>
      <div ref={body} data-section={section.id} className="summary" />
      {userNotes.map((n) => (
        <div key={n.id} className="mt-2 flex items-start gap-2 rounded-xl bg-navy-soft px-3 py-2 text-sm">
          <NotebookPen size={16} className="mt-0.5 shrink-0 text-navy" aria-hidden />
          <p className="min-w-0 flex-1 whitespace-pre-wrap">{n.text}</p>
          <button type="button" aria-label="Apagar nota" onClick={() => removeNote(n)} className="-m-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted"><X size={16} /></button>
        </div>
      ))}
      {writing && (
        <div className="mt-2">
          <textarea autoFocus rows={3} value={text} onChange={(e) => setText(e.target.value)} className={field} placeholder="Sua nota (ex.: macete, dúvida, onde costuma cair)" aria-label="Nova nota" />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => { setWriting(false); setText('') }} className={btnSecondary}>Cancelar</button>
            <button type="button" disabled={!text.trim()} onClick={async () => { await addNote(summaryId, section.id, text); setWriting(false); setText('') }} className={btnPrimary}>Salvar nota</button>
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" aria-pressed={isRead} onClick={() => setSectionRead(summaryId, section.id, !isRead)}
          className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold ${isRead ? 'bg-ok text-white' : 'border border-line bg-card text-navy'}`}>
          <Check size={18} aria-hidden /> {isRead ? 'Lida' : 'Marcar como lida'}
        </button>
        {!writing && <button type="button" onClick={() => setWriting(true)} className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 text-sm font-medium"><NotebookPen size={17} aria-hidden /> Nota</button>}
        {highlights.length > 0 && <span className="flex items-center gap-1 text-xs text-muted"><FileText size={14} aria-hidden /> {highlights.length} destaque{highlights.length > 1 ? 's' : ''}</span>}
      </div>
    </section>
  )
})

/** Fim da seção: rascunhos de cartão a validar. */
function SectionDrafts({ summaryId, sectionId, cards }: { summaryId: string; sectionId: string; cards: TCard[] }) {
  const drafts = cards.filter((c) => c.validation === 'rascunho')
  if (!drafts.length) return null
  return (
    <div className="-mt-3 mb-5">
      <Link to={`/estudar/validar?secao=${encodeURIComponent(summaryId + '#' + sectionId)}`}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-card px-3.5 text-sm font-medium text-navy">{drafts.length} rascunho{drafts.length > 1 ? 's' : ''} para validar</Link>
    </div>
  )
}

/** Fim do bloco: testar as seções do bloco juntas (recuperação logo após ler) e, se quiser, somar o que ficou para trás. */
const pct = (x: number) => `${Math.round(x * 100)}%`
const dm = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

function BlockTest({ perf, b, of, first, ids, allRead, left, behind }: { perf: BlockPerf; b: RBlock; of: number; first: string; ids: string[]; allRead: boolean; left: number; behind: string[] }) {
  if (!ids.length) return null
  const done = allRead && left === 0 && perf.status !== 'fraco' && perf.status !== 'refazer'
  return (
    <div className="-mt-2 mb-6 rounded-2xl border border-navy/25 bg-card p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Fim do bloco {b.n} de {of}</p>
      {perf.last && <p className="mb-1 text-sm"><BlockBadge perf={perf} /> <span className="text-muted">último teste {perf.last.correct} de {perf.last.answered} em {dm(perf.last.at)}{perf.prev ? ` (antes ${pct(perf.prev.acc)})` : ''}{perf.tries > 1 && perf.mean !== null ? ` · média ${pct(perf.mean)} em ${perf.tries}` : ''}</span></p>}
      <p className="mb-2 text-sm text-muted">{b.sectionIds.length} seç{b.sectionIds.length > 1 ? 'ões' : 'ão'} desde “{first.length > 60 ? first.slice(0, 60) + '…' : first}” · {ids.length} cartões</p>
      {done
        ? <><p className="text-sm font-medium text-ok">✓ Bloco testado depois da leitura.</p><Link to={sessionLink(ids, `Refazer o bloco ${b.n}`)} className="mt-1 inline-block text-sm text-navy underline">Refazer mesmo assim</Link></>
        : <Link to={sessionLink(ids, `Testar o bloco ${b.n}`)} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-navy px-4 text-[0.95rem] font-semibold text-paper"><Layers size={18} aria-hidden /> {perf.status === 'fraco' || perf.status === 'refazer' ? 'Refazer' : 'Testar'} o bloco {b.n} ({Math.min(ids.length, MAX_SESSION)})</Link>}
      {behind.length > 0 && <Link to={sessionLink([...ids, ...behind], `Bloco ${b.n} + pendentes`)} className="mt-2 flex min-h-[44px] items-center justify-center rounded-xl border border-line px-3 text-sm font-medium text-navy">Somar os {behind.length} de blocos anteriores ainda não testados</Link>}
      {!done && <p className="mt-2 text-xs text-muted">Pode seguir lendo: o que não testar agora fica somado para o teste final.</p>}
    </div>
  )
}

/** Fim do resumo: tudo o que foi lido e ainda não testado, em sessões de até 50 cartões. */
function FinalTest({ pending, readAll }: { pending: string[]; readAll: boolean }) {
  if (!pending.length && !readAll) return null
  return (
    <div className="mb-6 rounded-2xl border border-line bg-card p-4">
      <p className="font-semibold">Teste final</p>
      {pending.length
        ? <>
          <p className="mb-3 mt-1 text-sm text-muted">{pending.length} cartões das seções lidas ainda não foram respondidos depois da leitura.{pending.length > MAX_SESSION ? ` Cada rodada leva ${MAX_SESSION}; ao terminar, volte aqui para a próxima.` : ''}</p>
          <Link to={sessionLink(pending, 'Teste final do resumo')} className={btnPrimary}><Layers size={18} aria-hidden /> Testar {Math.min(pending.length, MAX_SESSION)} de {pending.length}</Link>
        </>
        : <p className="mt-1 text-sm text-ok">✓ Tudo o que você leu já foi testado.</p>}
    </div>
  )
}
