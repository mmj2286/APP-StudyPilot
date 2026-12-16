import type { TableName } from '../schemas/entities'

export const TABLE_LABELS: Record<TableName, string> = {
  disciplines: 'Matérias',
  bibItems: 'Itens da bibliografia',
  topics: 'Assuntos',
  planVersions: 'Versões do plano',
  planWeeks: 'Semanas do plano',
  planItems: 'Atividades do plano',
  studySessions: 'Sessões de estudo',
  summaries: 'Resumos',
  summaryAssets: 'Imagens dos resumos',
  userNotes: 'Notas pessoais',
  cards: 'Cartões',
  cardStates: 'Agendamentos de cartões',
  reviewLogs: 'Revisões feitas',
  norms: 'Normas (legislação)',
  provisions: 'Dispositivos das normas',
  questions: 'Questões (banco)',
  simulations: 'Simulados feitos',
  contents: 'Conteúdos visuais (RIPEAM, desenhos, mapa)',
  settings: 'Configurações',
  meta: 'Informações de backup',
}

export function formatDateTime(iso?: string): string {
  if (!iso) return 'nunca'
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
