import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, FileCheck2, Play, SlidersHorizontal } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { createSimulation, listSimulations, readiness } from '../../data/exam'
import { CUT, FULL_COUNT, FULL_MINUTES, SCALE, fmtPts } from '../../domain/exam'
import { fmtDate } from '../../lib/dates'

/** Simulados (RF-08): prontidão por matéria, prova completa ou personalizada, histórico. */
export function ExamHomePage() {
  const navigate = useNavigate()
  const data = useLiveQuery(async () => ({ ready: await readiness(), sims: await listSimulations() }), [])
  const [custom, setCustom] = useState(false)
  const [disc, setDisc] = useState<string[] | null>(null)
  const [count, setCount] = useState(20)
  const [minutes, setMinutes] = useState(80)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const start = async (mode: 'completa' | 'personalizado') => {
    setBusy(true); setErr('')
    try {
      const s = await createSimulation({ mode, disciplines: disc ?? data!.ready.map((r) => r.discipline), count, minutes })
      navigate(`/simulados/${s.id}`)
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  if (!data) return <Page title="Simulados" purpose="Carregando…" />
  const open = data.sims.find((s) => !s.finishedAt)
  const done = data.sims.filter((s) => s.finishedAt)
  const chosen = disc ?? data.ready.map((r) => r.discipline)
  const totalAvail = data.ready.reduce((a, r) => a + r.bank, 0)

  return (
    <Page title="Simulados" purpose={`Prova no formato do PSCPP: 5 opções, nota de 0 a ${SCALE}, corte de eliminação em ${CUT} pontos.`}>
      {open && (
        <Link to={`/simulados/${open.id}`} className="mb-4 flex min-h-[56px] items-center gap-3 rounded-2xl bg-amber/15 px-4 font-semibold text-ink">
          <Play size={20} aria-hidden /> <span className="flex-1">Continuar simulado em andamento ({open.answers.filter((a) => a >= 0).length}/{open.items.length})</span><ChevronRight size={18} aria-hidden />
        </Link>
      )}
      <button type="button" disabled={busy} onClick={() => start('completa')} className={`${btnPrimary} mb-2`}><FileCheck2 size={20} aria-hidden /> Prova completa ({Math.min(FULL_COUNT, totalAvail)} questões{totalAvail < FULL_COUNT ? ` de ${FULL_COUNT}` : ''}, {FULL_MINUTES / 60} h)</button>
      <button type="button" onClick={() => setCustom(!custom)} className={`${btnSecondary} mb-4`}><SlidersHorizontal size={18} aria-hidden /> Personalizado</button>
      {custom && (
        <Card className="mb-4 space-y-3">
          <p className="text-sm font-medium">Matérias</p>
          <div className="grid gap-2">
            {data.ready.map((r) => {
              const on = chosen.includes(r.discipline)
              const avail = r.bank
              return <button key={r.discipline} type="button" aria-pressed={on} onClick={() => setDisc(on ? chosen.filter((d) => d !== r.discipline) : [...chosen, r.discipline])}
                className={`flex min-h-[48px] items-center gap-3 rounded-xl px-3 py-2 text-left text-sm ${on ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border text-xs ${on ? 'border-paper' : 'border-line'}`} aria-hidden>{on ? '✓' : ''}</span>
                <span className="flex-1 font-medium">{r.name}</span>
                <span className={`shrink-0 text-xs ${on ? 'text-paper/80' : 'text-muted'}`}>{avail} {avail === 1 ? 'questão' : 'questões'}</span>
              </button>
            })}
          </div>
          <label className="block text-sm font-medium">Questões
            <input type="number" inputMode="numeric" min={5} max={100} value={count} onChange={(e) => setCount(Math.max(5, Math.min(100, Number(e.target.value) || 5)))} className={`${field} text-base`} />
          </label>
          <label className="block text-sm font-medium">Tempo (minutos)
            <input type="number" inputMode="numeric" min={5} max={300} value={minutes} onChange={(e) => setMinutes(Math.max(5, Math.min(300, Number(e.target.value) || 5)))} className={`${field} text-base`} />
          </label>
          <p className="text-xs text-muted">Na prova real, cerca de 4 min por questão ({FULL_MINUTES} min para ~{FULL_COUNT}).</p>
          <button type="button" disabled={busy || !chosen.length} onClick={() => start('personalizado')} className={btnPrimary}>Começar personalizado</button>
        </Card>
      )}
      {err && <p className="mb-3 text-sm text-bad">{err}</p>}

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Prontidão por matéria</h2>
      <Card className="mb-4 p-0">
        <ul className="divide-y divide-line">
          {data.ready.map((r) => (
            <li key={r.discipline} className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-2"><span className="text-sm font-medium">{r.name}</span><span className="shrink-0 text-sm font-semibold text-navy">{Math.round(r.pct * 100)}%</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-ok" style={{ width: `${r.pct * 100}%` }} /></div>
              <p className="mt-1 text-xs text-muted">{r.ready} de {r.items} itens em consolidação ou dominados · {r.bank} {r.bank === 1 ? 'questão aprovada' : 'questões aprovadas'} no banco</p>
            </li>
          ))}
        </ul>
      </Card>
      <p className="mb-4 text-xs text-muted">Dá para fazer quando quiser. O simulado usa só questões aprovadas do banco, no estilo da banca (com contexto e bibliografia); se faltarem questões numa matéria, ele sai menor e o tempo é proporcional. Aprove questões em Estudar → Questões.</p>

      {done.length > 0 && (
        <>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Histórico</h2>
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {done.map((s) => (
                <li key={s.id}>
                  <Link to={`/simulados/${s.id}`} className="flex min-h-[56px] items-center gap-3 px-4 py-2">
                    <span className="flex-1"><span className="block font-medium">{fmtDate(s.startedAt.slice(0, 10), true)} · {s.config.mode === 'completa' ? 'Prova completa' : `Personalizado (${s.config.disciplines.map((d) => data.ready.find((r) => r.discipline === d)?.name ?? '').join(', ')})`}</span>
                      <span className="block text-xs text-muted">{s.score!.correct}/{s.items.length} acertos · {Math.round(s.score!.durationSec / 60)} min</span></span>
                    <span className={`text-lg font-semibold ${s.score!.grade70 >= CUT ? 'text-ok' : 'text-bad'}`}>{fmtPts(s.score!.grade70)}</span>
                    <ChevronRight size={18} className="text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </Page>
  )
}
