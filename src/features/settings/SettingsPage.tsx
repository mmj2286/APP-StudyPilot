import { Page, Upcoming } from '../../ui/Page'
export function SettingsPage() {
  return (
    <Page title="Ajustes e backup" purpose="Seus dados ficam só neste aparelho. Faça backup para não perdê-los e para levá-los ao iPhone.">
      <Upcoming stage="E1" what="Exportar e restaurar backup (JSON), importar o pacote de conteúdo e ajustar horas por dia e retenção desejada." />
    </Page>
  )
}
