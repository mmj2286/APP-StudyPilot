import { Page, Upcoming } from '../../ui/Page'
import { sections } from '../../app/routes'
const s = sections[2]!
export function LibraryPage() {
  return <Page title={s.title} purpose={s.purpose}><Upcoming stage="E2–E3" what="Itens da bibliografia (aba Mapeamento), cobertura e leitura dos resumos revisados." /></Page>
}
