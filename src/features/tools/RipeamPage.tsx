import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Search, X } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary } from '../../ui/Sheet'
import { listRipeam, logRipeam, ripeamOrder } from '../../data/contents'
import { useNames } from '../../data/names'
import { ASPECT_LABEL, ASPECTS, COLOR_HEX, COLOR_LABEL, makeQuiz, matchShapes, matchStack, sameSound, searchText, seenLights, SHAPE_LABEL, SHAPES, type Aspect, type Color, type QuizQ, type RipeamEntry, type Shape } from '../../domain/ripeam'
import { quadrant, type Conf } from '../../domain/confidence'
import { ConfidencePicker, QuadBadge } from '../study/Confidence'
import { DayView, NightView, SoundButton } from './RipeamView'

type Tab = 'consultar' | 'visual' | 'quiz'
const firstAspect = (e: RipeamEntry) => ASPECTS.find((a) => seenLights(e.d.night, a).length > 0)

/** RF-17: consulta rápida de luzes, marcas e sinais sonoros do RIPEAM. */
export function RipeamPage() {
  const list = useLiveQuery(listRipeam, [])
  const [tab, setTab] = useState<Tab>('consultar')
  if (!list) return <Page title="RIPEAM visual" purpose="Carregando…" />
  return (
    <Page wide title="RIPEAM visual" purpose="Luzes, marcas e apitos: consulte por situação, ache pelo que você vê e treine no quiz.">
      {!list.length
        ? <Card><p className="text-sm text-muted">O catálogo ainda não chegou a este aparelho. Sincronize em Ajustes.</p></Card>
        : <>
          <div className="mb-4 grid grid-cols-3 gap-2" role="tablist">
            {([['consultar', 'Consultar'], ['visual', 'O que vejo?'], ['quiz', 'Quiz']] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`min-h-[44px] rounded-xl text-sm font-semibold ${tab === k ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{l}</button>
            ))}
          </div>
          {tab === 'consultar' && <Consult list={list} />}
          {tab === 'visual' && <Visual list={list} />}
          {tab === 'quiz' && <Quiz list={list} />}
        </>}
    </Page>
  )
}

function EntryList({ list }: { list: RipeamEntry[] }) {
  return (
    <Card className="p-0">
      <ul className="divide-y divide-line">
        {list.map((e) => (
          <li key={e.id}><Link to={`/ferramentas/ripeam/${e.id}`} className="flex min-h-[64px] items-center gap-3 px-3 py-2">
            <span className="w-20 shrink-0 overflow-hidden rounded-lg">{firstAspect(e) ? <NightView n={e.d.night} aspect={firstAspect(e)!} small /> : <span className="flex h-12 items-center justify-center rounded-lg bg-line text-xs text-muted">apito</span>}</span>
            <span className="min-w-0 flex-1"><span className="block text-[0.95rem] leading-snug">{e.title}</span><span className="block text-xs text-muted">{e.d.rule}{e.d.sounds[0] ? ` · ${e.d.sounds[0].pattern}` : ''}</span></span>
            <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
          </Link></li>
        ))}
        {!list.length && <li className="px-4 py-6 text-center text-sm text-muted">Nada encontrado.</li>}
      </ul>
    </Card>
  )
}

function Consult({ list }: { list: RipeamEntry[] }) {
  const [q, setQ] = useState('')
  const found = useMemo(() => searchText(list, q), [list, q])
  return (
    <>
      <label className="mb-3 flex min-h-[48px] items-center gap-2 rounded-xl border border-line bg-card px-3">
        <Search size={18} className="text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Situação: pesca, rebocando, sem governo, fundeada…" aria-label="Buscar situação" className="min-w-0 flex-1 bg-transparent outline-none" />
        {q && <button type="button" onClick={() => setQ('')} aria-label="Limpar"><X size={18} /></button>}
      </label>
      <EntryList list={found} />
    </>
  )
}

function Visual({ list }: { list: RipeamEntry[] }) {
  const [mode, setMode] = useState<'noite' | 'dia'>('noite')
  const [seq, setSeq] = useState<Color[]>([])
  const [shapes, setShapes] = useState<Shape[]>([])
  const [bordos, setBordos] = useState<boolean | undefined>()
  const [mastro, setMastro] = useState<boolean | undefined>()
  const found = mode === 'noite' ? matchStack(list, seq, { bordos, mastro }) : matchShapes(list, shapes)
  const tri = (v: boolean | undefined, set: (x: boolean | undefined) => void, label: string) => (
    <div className="flex items-center justify-between gap-2 text-sm"><span>{label}</span>
      <span className="flex gap-1">{([[undefined, 'tanto faz'], [true, 'sim'], [false, 'não']] as const).map(([x, l]) => <button key={l} type="button" aria-pressed={v === x} onClick={() => set(x)} className={`min-h-[36px] rounded-lg px-2 text-xs font-semibold ${v === x ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{l}</button>)}</span>
    </div>
  )
  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {(['noite', 'dia'] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`min-h-[40px] rounded-xl text-sm font-semibold ${mode === m ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{m === 'noite' ? 'À noite (luzes)' : 'De dia (marcas)'}</button>)}
      </div>
      <Card className="mb-3 grid gap-3">
        {mode === 'noite' ? <>
          <p className="text-sm">Monte a coluna de luzes circulares que você vê, <b>de cima para baixo</b>:</p>
          <div className="flex flex-wrap gap-2">
            {(['R', 'W', 'G', 'Y'] as Color[]).map((c) => <button key={c} type="button" disabled={seq.length >= 3} onClick={() => setSeq([...seq, c])} className="flex min-h-[40px] items-center gap-2 rounded-lg border border-line bg-card px-3 text-sm"><span className="h-4 w-4 rounded-full border border-line" style={{ background: COLOR_HEX[c] }} />{COLOR_LABEL[c]}</button>)}
            {seq.length > 0 && <button type="button" onClick={() => setSeq([])} className="min-h-[40px] px-2 text-sm text-navy underline">limpar</button>}
          </div>
          <p className="text-sm text-muted">Coluna: {seq.length ? seq.map((c) => COLOR_LABEL[c]).join(' sobre ') : 'nenhuma (qualquer)'}</p>
          {tri(bordos, setBordos, 'Vejo luz verde ou encarnada de bordo?')}
          {tri(mastro, setMastro, 'Vejo luz branca de mastro?')}
        </> : <>
          <p className="text-sm">Monte as marcas que você vê, <b>de cima para baixo</b>:</p>
          <div className="flex flex-wrap gap-2">{SHAPES.map((s) => <button key={s} type="button" disabled={shapes.length >= 3} onClick={() => setShapes([...shapes, s])} className="min-h-[40px] rounded-lg border border-line bg-card px-3 text-sm">{SHAPE_LABEL[s]}</button>)}</div>
          <p className="text-sm text-muted">Marcas: {shapes.length ? shapes.map((s) => SHAPE_LABEL[s]).join(' / ') : 'nenhuma (qualquer)'} {shapes.length > 0 && <button type="button" onClick={() => setShapes([])} className="ml-1 text-navy underline">limpar</button>}</p>
        </>}
      </Card>
      <p className="mb-2 text-sm font-medium">{found.length} situação(ões)</p>
      <EntryList list={found} />
    </>
  )
}

/** Detalhe de uma situação: luzes de cada lado, marcas, apitos, explicação e como lembrar. */
export function RipeamDetailPage() {
  const { id } = useParams()
  const names = useNames()
  const list = useLiveQuery(listRipeam, [])
  const [aspect, setAspect] = useState<Aspect>('proa')
  const e = list?.find((x) => x.id === id)
  if (!list) return <Page title="RIPEAM visual" purpose="Carregando…" />
  if (!e) return <Page title="RIPEAM visual" purpose="Situação não encontrada."><Link to="/ferramentas/ripeam" className={btnSecondary}>Voltar</Link></Page>
  const hasLights = !!firstAspect(e)
  return (
    <Page wide title={e.title} purpose={`${e.d.rule}${e.d.minL ? ` · L ≥ ${e.d.minL} m` : ''}${e.d.maxL ? ` · L < ${e.d.maxL} m` : ''}`}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          {hasLights && <>
            <div className="mb-2 grid grid-cols-4 gap-1" role="radiogroup" aria-label="De onde você olha">
              {ASPECTS.map((a) => <button key={a} type="button" role="radio" aria-checked={aspect === a} onClick={() => setAspect(a)} className={`min-h-[40px] rounded-lg text-xs font-semibold ${aspect === a ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{a === 'proa' ? 'de frente' : a === 'popa' ? 'por ré' : a}</button>)}
            </div>
            <NightView n={e.d.night} aspect={aspect} />
          </>}
          {e.d.day && <div className="mt-3"><p className="mb-1 text-sm font-medium">De dia</p><DayView day={e.d.day} /></div>}
        </div>
        <div>
          <Card className="mb-3 text-sm"><p>{e.d.explain}</p>{e.d.memo && <p className="mt-2 rounded-lg bg-amber/10 p-2"><b>Para lembrar:</b> {e.d.memo}</p>}</Card>
          {e.d.sounds.length > 0 && <Card className="mb-3 text-sm">
            <p className="mb-1 font-medium">Sinais sonoros</p>
            <ul className="grid gap-2">{e.d.sounds.map((s) => <li key={s.when + s.pattern} className="flex items-center justify-between gap-2"><span><b className="font-mono text-base">{s.pattern}</b> <span className="text-muted">— {s.when}{s.interval ? `, ${s.interval}` : ''}</span></span><SoundButton pattern={s.pattern} /></li>)}</ul>
            <p className="mt-2 text-xs text-muted">• apito curto (≈ 1 s) · — apito longo (4 a 6 s)</p>
          </Card>}
          <p className="text-xs text-muted">Fonte: {names.item(e.itemCode)} — {e.locator}.</p>
          <Link to="/ferramentas/ripeam" className={`${btnSecondary} mt-3`}>Voltar ao RIPEAM visual</Link>
        </div>
      </div>
    </Page>
  )
}

function Quiz({ list }: { list: RipeamEntry[] }) {
  const order = useLiveQuery(() => ripeamOrder(list), [list.length])
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [conf, setConf] = useState<Conf | undefined>()
  const [score, setScore] = useState({ ok: 0, n: 0 })
  const t0 = useRef(Date.now())
  const q: QuizQ | null = useMemo(() => {
    if (!order?.length) return null
    const target = list.find((e) => e.id === order[i % order.length])
    return target ? makeQuiz(target, list, Math.random) : null
  }, [order, i, list])
  if (!q) return <p className="text-sm text-muted">Carregando…</p>
  const right = chosen === q.entry.id
  const next = () => { setI(i + 1); setChosen(null); setConf(undefined); t0.current = Date.now() }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <p className="mb-2 text-sm font-medium">{q.mode === 'som' ? 'Você ouve este sinal. Quem é ou o que significa?' : q.mode === 'dia' ? 'De dia você vê estas marcas. Que situação é?' : `À noite você vê isto ${ASPECT_LABEL[q.aspect]}. Que situação é?`}</p>
        {q.mode === 'noite' && <NightView n={q.entry.d.night} aspect={q.aspect} />}
        {q.mode === 'dia' && q.entry.d.day && <DayView day={{ ...q.entry.d.day, note: undefined }} />}
        {q.mode === 'som' && <Card className="flex items-center justify-between"><b className="font-mono text-2xl">{q.entry.d.sounds[0]!.pattern}</b><SoundButton pattern={q.entry.d.sounds[0]!.pattern} /></Card>}
        {score.n > 0 && <p className="mt-2 text-center text-xs text-muted">{score.ok} de {score.n} nesta rodada</p>}
      </div>
      <div>
        <div className="grid gap-2" role="radiogroup" aria-label="Alternativas">
          {q.options.map((o) => {
            const isC = chosen === o.id, show = !!conf
            return <button key={o.id} type="button" role="radio" aria-checked={isC} disabled={!!conf} onClick={() => setChosen(o.id)}
              className={`min-h-[52px] rounded-xl border px-3 py-2 text-left text-sm ${show && o.id === q.entry.id ? 'border-ok bg-ok/10' : show && isC ? 'border-bad bg-bad/10' : isC ? 'border-navy ring-2 ring-navy' : 'border-line bg-card'}`}>{o.title}</button>
          })}
        </div>
        {chosen && !conf && <ConfidencePicker label="Antes de conferir: quão seguro você está?" onPick={(c) => {
          setConf(c)
          const ok = chosen === q.entry.id
          setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), n: s.n + 1 }))
          void logRipeam(q.entry, ok, Date.now() - t0.current, c, list.find((x) => x.id === chosen)?.title)
        }} />}
        {conf && <>
          <div className="my-3"><QuadBadge q={quadrant(right, conf)} hint /></div>
          <Card className="mb-3 text-sm"><p className="font-medium">{q.entry.title} — {q.entry.d.rule}</p><p className="mt-1 text-muted">{q.entry.d.explain}</p>{q.entry.d.memo && <p className="mt-2"><b>Para lembrar:</b> {q.entry.d.memo}</p>}{q.mode === 'som' && sameSound(q.entry, list).length > 0 && <p className="mt-2 text-muted"><b>Mesmo sinal:</b> {sameSound(q.entry, list).map((x) => x.title).join('; ')}.</p>}</Card>
          <button type="button" onClick={next} className={btnPrimary}>Próxima</button>
        </>}
      </div>
    </div>
  )
}
