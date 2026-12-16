import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary } from '../../ui/Sheet'
import { confidenceReport } from '../../data/mastery'
import { useNames } from '../../data/names'
import { CONF_LABEL, QUAD_HINT, QUADRANTS, type Calibration } from '../../domain/confidence'
import { QuadBadge } from '../study/Confidence'

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`)

/** RF-14: compara a confiança informada antes da resposta com o resultado real. */
export function ConfidencePage() {
  const names = useNames()
  const r = useLiveQuery(() => confidenceReport(), [])
  if (!r) return <Page title="Confiança × resultado" purpose="Carregando…" />
  const ill = [...r.illusionCards.slice(0, 40)], fra = r.fragileCards.slice(0, 40)
  return (
    <Page title="Confiança × resultado" purpose="O que você realmente sabe, comparando a segurança que você declarou com o acerto, nos últimos 60 dias.">
      <p className="mb-3 text-xs text-muted">Por que funciona: errar com certeza mostra o que você acha que sabe e não sabe; acertar chutando mostra o que ainda não está firme. São os pontos que a leitura não revela.</p>
      {r.all.n === 0
        ? <Card className="mb-4"><p className="text-sm text-muted">Ainda não há respostas com confiança. Nos cartões e no treino de questões, informe a confiança antes de ver a resposta.</p></Card>
        : <>
          <div className="mb-4 grid grid-cols-2 gap-2">
            {QUADRANTS.map((k) => (
              <Card key={k} className="p-3">
                <QuadBadge q={k} />
                <p className="mt-1 text-2xl font-semibold">{r.all.quadrants[k]}</p>
                <p className="text-xs text-muted">{QUAD_HINT[k]}</p>
              </Card>
            ))}
          </div>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Calibração</h2>
          <Card className="mb-4"><Levels cal={r.all} />
            {r.all.bias !== null && <p className="mt-2 text-xs text-muted">{r.all.bias < -0.1 ? 'Você tende a se achar mais seguro do que está: desconfie das "certezas".' : r.all.bias > 0.1 ? 'Você sabe mais do que acredita: pode confiar mais em si.' : 'Sua confiança está bem calibrada.'}</p>}
          </Card>
          {r.byDisc.length > 0 && <>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Por matéria</h2>
            <Card className="mb-4 p-0"><ul className="divide-y divide-line">
              {r.byDisc.sort((a, b) => b.cal.quadrants.ilusao - a.cal.quadrants.ilusao).map(({ disc, cal }) => (
                <li key={disc} className="px-4 py-2.5 text-sm">
                  <b>{names.disc(disc)}</b>
                  <p className="text-xs text-muted">{cal.n} respostas · domínio {cal.quadrants.dominio} · frágil {cal.quadrants.fragil} · lacuna {cal.quadrants.lacuna} · <span className="text-bad">ilusão {cal.quadrants.ilusao}</span></p>
                </li>
              ))}
            </ul></Card>
          </>}
        </>}
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Revisar agora</h2>
      <div className="grid gap-2">
        <Link aria-disabled={!ill.length} to={ill.length ? `/estudar/sessao?cartoes=${ill.join(',')}&titulo=${encodeURIComponent('Ilusões de domínio')}` : '#'} className={`${btnPrimary} ${ill.length ? '' : 'pointer-events-none opacity-50'}`}>Cartões que errei com certeza ({ill.length})</Link>
        <Link aria-disabled={!fra.length} to={fra.length ? `/estudar/sessao?cartoes=${fra.join(',')}&titulo=${encodeURIComponent('Acertos frágeis')}` : '#'} className={`${btnSecondary} ${fra.length ? '' : 'pointer-events-none opacity-50'}`}>Cartões que acertei sem segurança ({fra.length})</Link>
        {r.illusionQuestions.length + r.fragileQuestions.length > 0 && <Link to={`/questoes/treino?ids=${[...r.illusionQuestions, ...r.fragileQuestions].slice(0, 40).join(',')}`} className={btnSecondary}>Questões com ilusão ou acerto frágil ({Math.min(40, r.illusionQuestions.length + r.fragileQuestions.length)})</Link>}
      </div>
      {r.withoutConfidence > 0 && <p className="mt-3 text-xs text-muted">{r.withoutConfidence} respostas do período não têm confiança (anteriores a este recurso) e ficam fora da conta.</p>}
    </Page>
  )
}

function Levels({ cal }: { cal: Calibration }) {
  return (
    <ul className="grid gap-2">
      {cal.levels.map((l) => (
        <li key={l.conf} className="text-sm">
          <div className="flex justify-between"><span>{CONF_LABEL[l.conf]}</span><span className="tabular-nums">{l.n ? `${l.correct}/${l.n} · ${pct(l.acc)}` : '—'}</span></div>
          <div className="relative mt-1 h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-navy" style={{ width: `${(l.acc ?? 0) * 100}%` }} />
            <div className="absolute top-0 h-full w-0.5 bg-amber" style={{ left: `${l.expected * 100}%` }} title="esperado" />
          </div>
        </li>
      ))}
      <li className="text-[0.7rem] text-muted">Barra = acerto real · traço = acerto esperado para aquele nível.</li>
    </ul>
  )
}
