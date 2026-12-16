import type { TableName } from '../schemas/entities'

export const SYNC_PREFIX = 'sync/v1/'
/** Marca de substituição total (após restaurar backup em algum aparelho). */
export const RESET_PATH = 'sync/v1/reset.json'

/** Tabelas sincronizadas (meta é por aparelho; snapshots e device nunca saem do aparelho). */
export const SYNC_TABLES: TableName[] = [
  'disciplines', 'bibItems', 'topics', 'planVersions', 'planWeeks', 'planItems',
  'studySessions', 'summaries', 'summaryAssets', 'userNotes', 'cards', 'cardStates', 'reviewLogs', 'norms', 'provisions', 'questions', 'simulations', 'contents', 'settings',
]

type Row = { id: string; createdAt?: string; itemCode?: string; normId?: string }

/** Arquivos pequenos e estáveis: históricos por mês, resumos por item, demais tabelas num arquivo só. */
export function shardOf(table: TableName, row: Row): string {
  switch (table) {
    case 'reviewLogs':
    case 'studySessions':
    case 'simulations':
      return (row.createdAt ?? '0000-00').slice(0, 7)
    case 'summaries':
    case 'summaryAssets':
    case 'cards':
    case 'questions':
    case 'contents':
      return (row.itemCode ?? 'sem-item').replace(/[^A-Za-z0-9-]/g, '_')
    case 'provisions':
      return (row.normId ?? 'sem-norma').replace(/[^A-Za-z0-9-]/g, '_')
    default:
      return 'all'
  }
}

export function shardPath(table: TableName, shard: string): string {
  return `${SYNC_PREFIX}${table}/${shard}.json`
}

export function parseShardPath(path: string): { table: TableName; shard: string } | null {
  if (!path.startsWith(SYNC_PREFIX) || !path.endsWith('.json')) return null
  const [table, file] = path.slice(SYNC_PREFIX.length).split('/')
  if (!table || !file || !(SYNC_TABLES as string[]).includes(table)) return null
  return { table: table as TableName, shard: file.slice(0, -5) }
}
