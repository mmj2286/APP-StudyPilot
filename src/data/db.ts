import Dexie, { type Table } from 'dexie'
import type { TableName } from '../schemas/entities'

export const SCHEMA_VERSION = 6

type Row = Record<string, unknown> & { id: string }

export type SyncConfig = { owner: string; repo: string; branch: string; token: string; enabled: boolean }
export type DeviceRow = {
  id: 'device'
  deviceId: string
  sync?: SyncConfig
  /** caminho remoto → sha do blob que este aparelho já conhece */
  seen: Record<string, string>
  lastSyncAt?: string
  lastError?: string
  /** após restaurar backup: o próximo envio substitui os dados do GitHub */
  forcePush?: boolean
  /** marca da última "substituição total" que este aparelho já aplicou */
  resetId?: string
  /** pasta do projeto no computador (File System Access API) — só neste aparelho, nunca sincroniza */
  projectDir?: FileSystemDirectoryHandle
}

/** Banco local (IndexedDB). Toda mudança de esquema = nova db.version(n) + teste de migração. */
export class StudyPilotDB extends Dexie {
  disciplines!: Table<Row, string>
  bibItems!: Table<Row, string>
  topics!: Table<Row, string>
  planVersions!: Table<Row, string>
  planWeeks!: Table<Row, string>
  planItems!: Table<Row, string>
  studySessions!: Table<Row, string>
  summaries!: Table<Row, string>
  summaryAssets!: Table<Row, string>
  userNotes!: Table<Row, string>
  cards!: Table<Row, string>
  cardStates!: Table<Row, string>
  reviewLogs!: Table<Row, string>
  norms!: Table<Row, string>
  questions!: Table<Row, string>
  simulations!: Table<Row, string>
  contents!: Table<Row, string>
  provisions!: Table<Row, string>
  settings!: Table<Row, string>
  meta!: Table<Row, string>
  snapshots!: Table<{ id: string; createdAt: string; reason: string; data: string }, string>
  /** Só deste aparelho: chave de sincronização e estado. Nunca vai para backup nem para o GitHub. */
  device!: Table<DeviceRow, string>

  constructor(name = 'studypilot') {
    super(name)
    this.version(1).stores({
      disciplines: 'id, code',
      bibItems: 'id, itemCode, disciplineCode, status',
      topics: 'id, itemCode, parentId',
      planVersions: 'id, kind',
      planWeeks: 'id, planVersionId, [planVersionId+weekNumber]',
      planItems: 'id, planVersionId, weekId, plannedDate, itemCode, status',
      studySessions: 'id, start, itemCode',
      summaries: 'id, itemCode, sourceHash',
      userNotes: 'id, summaryId',
      cards: 'id, itemCode, validation, origin',
      cardStates: 'id, cardId, due, state',
      reviewLogs: 'id, cardId, reviewedAt',
      settings: 'id',
      meta: 'id',
      snapshots: 'id, createdAt',
    })
    // v2 (E1.5): tabela local "device" para a sincronização opcional.
    this.version(2).stores({ device: 'id' })
    // v3 (E3): imagens dos resumos (por item) e índice por tipo de nota.
    this.version(3).stores({ summaryAssets: 'id, itemCode', userNotes: 'id, summaryId, sectionId, kind' })
    // v4 (E9): legislação — normas e dispositivos; cartões ganham o índice provisionId.
    this.version(4).stores({ norms: 'id, itemCode', provisions: 'id, normId, parentId', cards: 'id, itemCode, validation, origin, provisionId' })
    // v5 (simulados): banco de questões e simulados.
    this.version(5).stores({ questions: 'id, itemCode, validation', simulations: 'id, startedAt' })
    // v6 (E16–E18): conteúdo estruturado (RIPEAM visual, desenhos, mapa de conhecimento).
    this.version(6).stores({ contents: 'id, kind, itemCode' })
  }

  table_(name: TableName): Table<Row, string> {
    return this.table(name) as Table<Row, string>
  }
}

export let db = new StudyPilotDB()

/** Só para testes: troca o banco por um isolado. */
export function useTestDb(name: string) {
  db = new StudyPilotDB(name)
  return db
}
