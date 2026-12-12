import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Dumbbell, Hash, ListOrdered, Shuffle, X } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { allProvisions, listNorms, logDrill } from '../../data/legis'
import { buildDrills, checkNumber, drillFromLogId, type Drill, type DrillKind } from '../../domain/legis'

const KINDS: { k: DrillKind | 'misto'; label: string; desc: string; icon: typeof Hash }[] = [
  { k: 'misto', label: 'Misto', desc: 'metade números, metade artigos', icon: Shuffle },
  { k: 'numeros', label: 'Números', desc: 'prazos, quantidades e limites escondidos', icon: Hash },
  { k: 'dispositivo', label: 'Qual artigo?', desc: 'trecho do texto + 4 opções', icon: ListOrdered },
]
const ROUND = 10

/** Treino rápido de legislação (RF-07): perguntas geradas na hora a partir do texto vigente; erros vão para o caderno. */
export function DrillPage() {
  const [sp] = useSearchParams()
  const normParam = sp.get('norma') ?? ''
  const redo = sp.get('refazer')
  const data = useLiveQuery(async () => {
    const [norms, ps] = await Promise.all([listNorms(), allProvisions()])
    return { norms, ps }
  }, [])
  const [norma, setNorma] = useState(normParam)
  const [kind, setKind] = useState<DrillKind | 'misto'>('misto')
  const [round, setRound] = useState<Drill[] | null>(null)
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)

  const titles = useMemo(() => new Map((data?.norms ?? []).map((n) => [n.id, n.title])), [data])

  useEffect(() => {
    if (!data || !redo || round) return
    const ds = redo.split(',').map((id) => drillFromLogId(id, data.ps.filter((p) => p.normId === id.slice(4).split(':')[0]))).filter(Boolean) as Drill[]
    setRound(ds)
  }, [data, redo, round])

  const start = () => {
    if (!data) return
    const ps = norma ? data.ps.filter((p) => p.normId === norma) : data.ps
    setRound(buildDrills(ps, kind, ROUND))
    setI(0)
    setScore(0)
  }

  if (!data) return <Page title="Treino rápido" purpose="Carregando…" />

  if (!round) {
    return (
      <Page title="Treino rápido" purpose="10 perguntas tiradas do texto oficial: você responde e vê a correção na hora.">
        <label className="mb-4 block text-sm font-medium">Norma
          <select className={`${field} text-base`} value={norma} onChange={(e) => setNorma(e.target.value)}>
            <option value="">Todas as normas</option>
            {data.norms.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
          </select>
        </label>
        <p className="mb-2 text-sm font-medium">Tipo</p>
        <div className="mb-5 grid gap-2" role="radiogroup" aria-label="Tipo de treino">
          {KINDS.map(({ k, label, desc, icon: Icon }) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={`flex min-h-[56px] items-center gap-3 rounded-2xl px-4 text-left ${kind === k ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>
              <Icon size={20} aria-hidden /><span><span className="block font-semibold">{label}</span><span className={`block text-xs ${kind === k ? 'text-paper/80' : 'text-muted'}`}>{desc}</span></span>
            </button>
          ))}
        </div>
        <button type="button" onClick={start} disabled={!data.ps.length} className={btnPrimary}><Dumbbell size={20} aria-hidden /> Começar</button>
        {!data.ps.length && <p className="mt-3 text-sm text-muted">Nenhuma norma importada ainda.</p>}
      </Page>
    )
  }

  if (!round.length) return (
    <Page title="Treino rápido" purpose="Não há perguntas desse tipo nesta norma.">
      <button type="button" onClick={() => setRound(null)} className={btnSecondary}>Escolher outro treino</button>
    </Page>
  )

  if (i >= round.length) return (
    <Page title="Treino concluído" purpose={`Você acertou ${score} de ${round.length}.`}>
      <Card className="mb-4 text-center"><p className="text-4xl font-semibold text-navy">{score}/{round.length}</p><p className="mt-1 text-sm text-muted">{score === round.length ? 'Gabaritou!' : 'Os erros já estão no caderno de erros.'}</p></Card>
      <button type="button" onClick={() => (redo ? setRound(null) : start())} className={btnPrimary}><Dumbbell size={20} aria-hidden /> Nova rodada</button>
      <Link to="/estudar/erros" className={`${btnSecondary} mt-2`}>Ver caderno de erros</Link>
      <Link to="/legislacao" className={`${btnSecondary} mt-2`}>Voltar para Legislação</Link>
    </Page>
  )

  const d = round[i]!
  return (
    <Page title="Treino rápido" purpose={`Pergunta ${i + 1} de ${round.length} · ${titles.get(d.normId) ?? ''}`}>
      <Question key={d.id + i} d={d} normTitle={titles.get(d.normId) ?? ''} onDone={(ok) => { if (ok) setScore((s) => s + 1); setI(i + 1) }} />
    </Page>
  )
}

function Question({ d, normTitle, onDone }: { d: Drill; normTitle: string; onDone: (ok: boolean) => void }) {
  const t0 = useRef(Date.now())
  const [given, setGiven] = useState('')
  const [result, setResult] = useState<boolean | null>(null)
  const answer = async (g: string) => {
    if (result !== null) return
    const ok = d.kind === 'numeros' ? checkNumber(g, d.slot) : g === d.answer
    setGiven(g)
    setResult(ok)
    await logDrill(d, ok, g, Date.now() - t0.current)
  }
  return (
    <>
      <Card className="mb-4">
        {d.kind === 'numeros' ? (
          <>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Complete o número · {d.where}</p>
            <p className="whitespace-pre-line text-[1.08rem] leading-relaxed">{d.before}<span className={`mx-0.5 rounded px-1.5 font-semibold ${result === null ? 'bg-navy/10 text-navy' : result ? 'bg-ok/15 text-ok' : 'bg-bad/10 text-bad'}`}>{result === null ? '____' : d.slot.answer}</span>{d.after}</p>
          </>
        ) : (
          <>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Qual artigo trata disso?</p>
            <p className="whitespace-pre-line text-[1.05rem] leading-relaxed">{d.text}</p>
          </>
        )}
      </Card>

      {d.kind === 'numeros' && result === null && (
        <form onSubmit={(e) => { e.preventDefault(); if (given.trim()) void answer(given) }}>
          <label className="block text-sm font-medium">Sua resposta (algarismo ou por extenso)
            <input autoFocus value={given} onChange={(e) => setGiven(e.target.value)} inputMode="text" autoComplete="off" className={`${field} text-base`} placeholder="Ex.: 5 ou cinco" />
          </label>
          <button type="submit" disabled={!given.trim()} className={`${btnPrimary} mt-3`}>Conferir</button>
        </form>
      )}

      {d.kind === 'dispositivo' && (
        <div className="grid gap-2">
          {d.options.map((o) => {
            const state = result === null ? '' : o === d.answer ? 'border-ok bg-ok/10 text-ok' : o === given ? 'border-bad bg-bad/10 text-bad' : 'opacity-60'
            return (
              <button key={o} type="button" disabled={result !== null} onClick={() => answer(o)}
                className={`flex min-h-[52px] items-center justify-between rounded-xl border border-line bg-card px-4 text-left font-semibold ${state}`}>
                {o}{result !== null && o === d.answer && <Check size={18} aria-hidden />}{result === false && o === given && <X size={18} aria-hidden />}
              </button>
            )
          })}
        </div>
      )}

      {result !== null && (
        <div className="mt-4">
          <p className={`text-[1.05rem] font-semibold ${result ? 'text-ok' : 'text-bad'}`}>{result ? 'Acertou!' : 'Errou.'}</p>
          {d.kind === 'numeros' && !result && <p className="mt-1 text-sm">Sua resposta: <b>{given}</b> · correta: <b>{d.slot.answer}</b></p>}
          <p className="mt-1 text-xs text-muted">{d.kind === 'numeros' ? d.where : d.answer} · {normTitle}</p>
          <button type="button" autoFocus onClick={() => onDone(result)} className={`${btnPrimary} mt-3`}>Próxima</button>
        </div>
      )}
    </>
  )
}
