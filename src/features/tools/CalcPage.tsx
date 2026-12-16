import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Calculator, ChevronRight, Dices } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary } from '../../ui/Sheet'
import { useNames } from '../../data/names'
import { CALCS, checkAnswer, defaults, fmt, trainValues, type CalcDef, type Field, type Output, type Vals } from '../../domain/calc/calculators'
import { CalcDrawing } from './CalcDrawings'

/** RF-16: lista das calculadoras de manobra e estabilidade. */
export function CalcListPage() {
  return (
    <Page title="Calculadora de manobra" purpose="Fórmulas da bibliografia com passo a passo, desenho e modo treino.">
      <p className="mb-3 text-xs text-muted">Por que funciona: fazer a conta à mão e conferir o passo a passo fixa a fórmula e as unidades melhor do que reler o resumo.</p>
      <Card className="p-0">
        <ul className="divide-y divide-line">
          {CALCS.map((c) => (
            <li key={c.id}><Link to={`/ferramentas/calculadora/${c.id}`} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
              <Calculator size={20} className="shrink-0 text-navy" aria-hidden />
              <span className="min-w-0 flex-1"><span className="block font-medium">{c.title}</span><span className="block text-xs text-muted">{c.purpose}</span></span>
              <ChevronRight size={16} className="text-muted" aria-hidden />
            </Link></li>
          ))}
        </ul>
      </Card>
    </Page>
  )
}

/** Aceita "0,8", "0.8", "120.000" e "120000". */
export const num = (s: string) => {
  const t = s.trim().replace(/\s/g, '')
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'))
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''))
  return Number(t)
}

/** RF-16: uma calculadora — modo calcular (valores livres) e modo treino (você faz a conta). */
export function CalcPage() {
  const { id } = useParams()
  const c = CALCS.find((x) => x.id === id)
  if (!c) return <Page title="Calculadora" purpose="Calculadora não encontrada."><Link to="/ferramentas/calculadora" className={btnSecondary}>Voltar</Link></Page>
  return <CalcView key={c.id} c={c} />
}

function CalcView({ c }: { c: CalcDef }) {
  const names = useNames()
  const [mode, setMode] = useState<'calc' | 'treino'>('calc')
  const [vals, setVals] = useState<Vals>(() => defaults(c))
  const out = useMemo(() => safe(c, vals), [c, vals])
  return (
    <Page wide title={c.title} purpose={c.purpose}>
      <div className="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Modo">
        {([['calc', 'Calcular'], ['treino', 'Treinar']] as const).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)}
            className={`min-h-[44px] rounded-xl text-sm font-semibold ${mode === k ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{l}</button>
        ))}
      </div>
      {mode === 'calc'
        ? <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <Card className="mb-4 grid gap-3">{c.fields.map((f) => <FieldInput key={f.key} f={f} value={vals[f.key]} onChange={(x) => setVals((v) => ({ ...v, [f.key]: x }))} />)}</Card>
            <CalcDrawing kind={c.drawing} v={vals} />
          </div>
          <div>{out ? <OutputView out={out} /> : <Card><p className="text-sm text-bad">Confira os valores: a conta não fecha com esses números.</p></Card>}</div>
        </div>
        : <Train c={c} />}
      <p className="mt-4 text-xs text-muted">Fonte: {c.sources.map((s) => names.item(s)).filter(Boolean).join(' · ')}. Só fórmulas que constam nos resumos da bibliografia.</p>
    </Page>
  )
}

function safe(c: CalcDef, v: Vals): Output | null {
  try {
    const o = c.compute(v)
    return o.results.every((r) => Number.isFinite(r.value)) ? o : null
  } catch { return null }
}

function FieldInput({ f, value, onChange }: { f: Field; value: number; onChange: (x: number) => void }) {
  const [text, setText] = useState(fmt(value, decimals(f.step)))
  if (f.options) return (
    <label className="text-sm"><span className="mb-1 block font-medium">{f.label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="min-h-[44px] w-full rounded-xl border border-line bg-card px-3">
        {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
  return (
    <label className="text-sm"><span className="mb-1 block font-medium">{f.label}{f.unit && <span className="font-normal text-muted"> ({f.unit})</span>}</span>
      <input inputMode="decimal" value={text} aria-label={f.label}
        onChange={(e) => { setText(e.target.value); const x = num(e.target.value); if (Number.isFinite(x) && e.target.value.trim() !== '') onChange(x) }}
        className="min-h-[44px] w-full rounded-xl border border-line bg-card px-3 tabular-nums" />
    </label>
  )
}
const decimals = (step: number) => (String(step).split('.')[1]?.length ?? 0)

function OutputView({ out, hideResults }: { out: Output; hideResults?: boolean }) {
  return (
    <>
      {!hideResults && <Card className="mb-3">
        <ul className="grid gap-1">{out.results.map((r) => <li key={r.key + r.unit} className="flex justify-between gap-3"><span className="text-sm text-muted">{r.label}</span><b className="tabular-nums">{fmt(r.value, r.digits)} {r.unit}</b></li>)}</ul>
        {out.verdicts.map((v) => <p key={v.text} className={`mt-2 text-sm font-medium ${v.ok ? 'text-ok' : 'text-bad'}`}>{v.ok ? '✓' : '⚠'} {v.text}</p>)}
      </Card>}
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Passo a passo</h2>
      <Card className="mb-3 p-0">
        <ol className="divide-y divide-line">
          {out.steps.map((s, i) => (
            <li key={i} className="px-4 py-2.5 text-sm">
              <p><b>{i + 1}.</b> {s.text}</p>
              {s.formula && <p className="mt-0.5 font-mono text-[0.85rem] text-navy">{s.formula}</p>}
              {s.value && <p className="mt-0.5 tabular-nums text-muted">{s.value}</p>}
            </li>
          ))}
        </ol>
      </Card>
      {out.notes.length > 0 && <Card className="text-sm"><p className="mb-1 font-medium">Para lembrar</p><ul className="list-disc space-y-1 pl-5 text-muted">{out.notes.map((n) => <li key={n}>{n}</li>)}</ul></Card>}
    </>
  )
}

function Train({ c }: { c: CalcDef }) {
  const [vals, setVals] = useState<Vals>(() => trainValues(c, Math.random))
  const [ans, setAns] = useState('')
  const [shown, setShown] = useState(false)
  const [score, setScore] = useState({ ok: 0, n: 0 })
  const out = safe(c, vals)
  const target = out?.results.find((r) => r.key === c.trainKey)
  if (!out || !target) return <button type="button" className={btnSecondary} onClick={() => setVals(trainValues(c, Math.random))}><Dices size={18} aria-hidden /> Sortear outros valores</button>
  const right = shown && checkAnswer(target.value, num(ans), c.tolerance)
  const next = () => { setVals(trainValues(c, Math.random)); setAns(''); setShown(false) }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <Card className="mb-3">
          <p className="mb-2 text-sm font-medium">Dados</p>
          <ul className="grid gap-1 text-sm">{c.fields.filter((f) => f.train || f.options).map((f) => <li key={f.key} className="flex justify-between"><span className="text-muted">{f.label}</span><b className="tabular-nums">{f.options ? f.options.find((o) => o.value === vals[f.key])?.label : `${fmt(vals[f.key], decimals(f.train?.[2] ?? f.step))} ${f.unit}`}</b></li>)}</ul>
          <label className="mt-3 block text-sm"><span className="mb-1 block font-medium">Calcule: {target.label}{target.unit && ` (${target.unit})`}</span>
            <input inputMode="decimal" value={ans} disabled={shown} onChange={(e) => setAns(e.target.value)} aria-label="Sua resposta" className="min-h-[48px] w-full rounded-xl border border-line bg-card px-3 text-lg tabular-nums" />
          </label>
          {!shown
            ? <button type="button" disabled={!ans.trim()} onClick={() => { setShown(true); setScore((s) => ({ ok: s.ok + (checkAnswer(target.value, num(ans), c.tolerance) ? 1 : 0), n: s.n + 1 })) }} className={`${btnPrimary} mt-3`}>Conferir</button>
            : <>
              <p className={`mt-3 text-sm font-semibold ${right ? 'text-ok' : 'text-bad'}`}>{right ? '✓ Certo' : '✗ Não confere'} — resposta: {fmt(target.value, target.digits)} {target.unit}</p>
              <button type="button" onClick={next} className={`${btnPrimary} mt-3`}><Dices size={18} aria-hidden /> Próximo</button>
            </>}
          {score.n > 0 && <p className="mt-2 text-center text-xs text-muted">{score.ok} de {score.n} nesta rodada</p>}
        </Card>
        {shown && <CalcDrawing kind={c.drawing} v={vals} />}
      </div>
      <div>{shown ? <OutputView out={out} /> : <Card><p className="text-sm text-muted">Faça a conta no papel. Ao conferir, aparecem o passo a passo e o desenho.</p></Card>}</div>
    </div>
  )
}
