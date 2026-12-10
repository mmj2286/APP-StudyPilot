import { Page, Upcoming } from '../../ui/Page'
import { sections } from '../../app/routes'
const s = sections[1]!
export function PlanPage() {
  return <Page title={s.title} purpose={s.purpose}><Upcoming stage="E2" what="Importação do Cronograma da planilha, rebaseado para 04/01/2027 com 3 h/dia, nas visões de dia, semana e mês." /></Page>
}
