import { Page, Upcoming } from '../../ui/Page'
import { sections } from '../../app/routes'
const s = sections[4]!
export function ProgressPage() {
  return <Page title={s.title} purpose={s.purpose}><Upcoming stage="E5 / V2" what="Horas por dia e semana, retenção dos cartões e domínio por item, medido por acertos espaçados." /></Page>
}
