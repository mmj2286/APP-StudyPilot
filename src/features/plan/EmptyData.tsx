import { Link } from 'react-router-dom'
import { Card } from '../../ui/Page'

/** Estado vazio: os dados chegam pela sincronização (TD-18). */
export function EmptyData({ what }: { what: string }) {
  return (
    <Card>
      <p className="text-[0.95rem] font-medium">Ainda não há dados de {what} neste aparelho.</p>
      <p className="mt-1 text-sm text-muted">Eles chegam pela sincronização. Confira se ela está ligada e toque em "Sincronizar agora".</p>
      <Link to="/ajustes" className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-navy px-4 text-sm font-semibold text-paper">Abrir Ajustes</Link>
    </Card>
  )
}
