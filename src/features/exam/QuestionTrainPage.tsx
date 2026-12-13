import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Card, Page } from '../../ui/Page'
import { btnPrimary, btnSecondary } from '../../ui/Sheet'
import { getQuestion, logQuestion, type TQuestion } from '../../data/exam'
import { QuestionView } from './QuestionView'
import { useNames } from '../../data/names'

/** Treino de questões do banco com correção na hora (refazer do caderno de erros ou por item). */
export function QuestionTrainPage() {
  const names = useNames()
  const [sp] = useSearchParams()
  const ids = (sp.get('ids') ?? '').split(',').map((x) => x.replace(/^q:/, '')).filter(Boolean)
  const qs = useLiveQuery(async () => (await Promise.all(ids.map((id) => getQuestion(id)))).filter((q): q is TQuestion => !!q && !q.deletedAt), [sp.get('ids')])
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState(-1)
  const [score, setScore] = useState(0)
  const t0 = useRef(Date.now())
  if (!qs) return <Page title="Treino de questões" purpose="Carregando…" />
  if (!qs.length) return <Page title="Treino de questões" purpose="Nenhuma questão encontrada."><Link to="/questoes" className={btnSecondary}>Ir para Questões</Link></Page>
  if (i >= qs.length) return (
    <Page title="Treino concluído" purpose={`Você acertou ${score} de ${qs.length}.`}>
      <Link to="/estudar/erros" className={`${btnPrimary} mb-2`}>Ver caderno de erros</Link>
      <Link to="/simulados" className={btnSecondary}>Ir para Simulados</Link>
    </Page>
  )
  const q = qs[i]!
  return (
    <Page wide title="Treino de questões" purpose={`Questão ${i + 1} de ${qs.length} · ${names.full(q.itemCode)}`}>
      <Card className="mb-3">
        <QuestionView q={{ ...q, sourceLabel: q.source.locator }} chosen={chosen} reveal={chosen >= 0} split biblio={names.item(q.itemCode)}
          onChoose={chosen >= 0 ? undefined : async (c) => { setChosen(c); if (c === q.answer) setScore((s) => s + 1); await logQuestion(q, c, Date.now() - t0.current) }} />
      </Card>
      {chosen >= 0 && <button type="button" onClick={() => { setI(i + 1); setChosen(-1); t0.current = Date.now() }} className={btnPrimary}>Próxima</button>}
    </Page>
  )
}
