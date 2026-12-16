import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary } from '../../ui/Sheet'
import { getQuestion, logQuestion, type TQuestion } from '../../data/exam'
import { QuestionView } from './QuestionView'
import { useNames } from '../../data/names'
import { CONF_LABEL, quadrant, type Conf } from '../../domain/confidence'
import { ConfidencePicker, QuadBadge } from '../study/Confidence'

/** Treino de questões do banco com correção na hora (refazer do caderno de erros ou por item). */
export function QuestionTrainPage() {
  const names = useNames()
  const [sp] = useSearchParams()
  const ids = (sp.get('ids') ?? '').split(',').map((x) => x.replace(/^q:/, '')).filter(Boolean)
  const qs = useLiveQuery(async () => (await Promise.all(ids.map((id) => getQuestion(id)))).filter((q): q is TQuestion => !!q && !q.deletedAt), [sp.get('ids')])
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState(-1)
  const [score, setScore] = useState(0)
  const [conf, setConf] = useState<Conf | undefined>()
  const [quads, setQuads] = useState<string[]>([])
  const t0 = useRef(Date.now())
  if (!qs) return <Page title="Treino de questões" purpose="Carregando…" />
  if (!qs.length) return <Page title="Treino de questões" purpose="Nenhuma questão encontrada."><Link to="/questoes" className={btnSecondary}>Ir para Questões</Link></Page>
  if (i >= qs.length) return (
    <Page title="Treino concluído" purpose={`Você acertou ${score} de ${qs.length}.`}>
      {quads.length > 0 && <Card className="mb-3 text-sm">{(['dominio', 'fragil', 'lacuna', 'ilusao'] as const).map((k) => <span key={k} className="mr-3 inline-flex items-center gap-1"><QuadBadge q={k} /> {quads.filter((x) => x === k).length}</span>)}</Card>}
      <Link to="/estudar/erros" className={`${btnPrimary} mb-2`}>Ver caderno de erros</Link>
      <Link to="/simulados" className={btnSecondary}>Ir para Simulados</Link>
    </Page>
  )
  const q = qs[i]!
  return (
    <Page wide title="Treino de questões" purpose={`Questão ${i + 1} de ${qs.length} · ${names.full(q.itemCode)}`}>
      <Card className="mb-3">
        <QuestionView q={{ ...q, sourceLabel: q.source.locator }} chosen={chosen} reveal={!!conf} split biblio={names.item(q.itemCode)}
          onChoose={conf ? undefined : (c) => setChosen(c)} />
      </Card>
      {chosen >= 0 && !conf && <ConfidencePicker label="Antes de corrigir: quão seguro você está?" onPick={async (c) => {
        setConf(c)
        if (chosen === q.answer) setScore((s) => s + 1)
        setQuads((x) => [...x, quadrant(chosen === q.answer, c)])
        await logQuestion(q, chosen, Date.now() - t0.current, c)
      }} />}
      {conf && <Card className="mb-3 text-sm"><span className="text-muted">Você disse: <b className="text-ink">{CONF_LABEL[conf]}</b></span><div className="mt-1"><QuadBadge q={quadrant(chosen === q.answer, conf)} hint /></div></Card>}
      {conf && <button type="button" onClick={() => { setI(i + 1); setChosen(-1); setConf(undefined); t0.current = Date.now() }} className={btnPrimary}>Próxima</button>}
    </Page>
  )
}
