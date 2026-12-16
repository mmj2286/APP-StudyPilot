import { z } from 'zod'

/** Campos comuns a todas as entidades (specs/data-model.md – Convenções). */
const base = {
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().optional(),
  /** quando veio da planilha/ferramenta; se updatedAt == importedAt, o usuário não editou (TD-18) */
  importedAt: z.string().optional(),
}

export const Source = z.object({ itemCode: z.string(), locator: z.string(), file: z.string().optional() })

export const Discipline = z.object({ ...base, code: z.string(), name: z.string(), order: z.number() })

export const BibItem = z.object({
  ...base,
  itemCode: z.string(),
  disciplineCode: z.string(),
  title: z.string(),
  author: z.string().optional(),
  edition: z.string().optional(),
  year: z.string().optional(),
  type: z.string(),
  chaptersRequired: z.string().optional(),
  bookFile: z.string().optional(),
  summaryFiles: z.array(z.string()).default([]),
  priority: z.string().optional(),
  editalVersion: z.string(),
  order: z.number().optional(),
  /** PDFs originais que existem na pasta do projeto (caminhos relativos) */
  bookFiles: z.array(z.string()).default([]),
  /** situação do material (planilha: Situação/Arquivo/Como obter/Ação) */
  materialStatus: z.string().optional(),
  howToGet: z.string().optional(),
  action: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(['nao_iniciado', 'em_estudo', 'revisado', 'dominado', 'precisa_atualizacao', 'complementacao']),
})

export const Topic = z.object({ ...base, itemCode: z.string(), parentId: z.string().optional(), title: z.string(), order: z.number(), importance: z.number().min(1).max(3) })

export const PlanChange = z.object({ at: z.string(), text: z.string() })
export const PlanVersion = z.object({
  ...base, kind: z.enum(['original', 'ativo']), startDate: z.string(), weeklyHours: z.number(), createdFrom: z.string(), notes: z.string().optional(),
  /** horas de conteúdo novo por semana (plano ativo) */
  contentHoursPerWeek: z.number().min(1).max(60).optional(),
  /** reprogramação: itens não concluídos são redistribuídos a partir desta data */
  resumeDate: z.string().optional(),
  finalReviewStart: z.string().optional(),
  endDate: z.string().optional(),
  milestones: z.array(z.object({ date: z.string(), text: z.string() })).default([]),
  history: z.array(PlanChange).default([]),
})

export const PlanWeek = z.object({
  ...base, planVersionId: z.string(), weekNumber: z.number(), start: z.string(), end: z.string(), phase: z.string(),
  originalText: z.string(), hoursContent: z.number(), hoursEnglish: z.number(), hoursReview: z.number(),
})

export const ActivityType = z.enum(['leitura', 'resumo', 'legislacao', 'cartoes', 'questoes', 'simulado', 'erros', 'ingles'])
export const PlanStatus = z.enum(['nao_iniciado', 'em_andamento', 'concluido', 'revisao_necessaria', 'reprogramado'])

export const PlanItem = z.object({
  ...base, planVersionId: z.string(), weekId: z.string().optional(), itemCode: z.string().optional(), activityType: ActivityType,
  order: z.number().optional(), title: z.string().optional(), completedAt: z.string().optional(),
  plannedDate: z.string(), estimatedMin: z.number(), actualMin: z.number().default(0), status: PlanStatus,
  rescheduledFromId: z.string().optional(), notes: z.string().optional(),
})

export const StudySession = z.object({
  ...base, start: z.string(), end: z.string(), durationMin: z.number(),
  block: z.enum(['revisao', 'conteudo', 'pratica', 'fechamento', 'extra']),
  planItemId: z.string().optional(), itemCode: z.string().optional(), isExtra: z.boolean().default(false),
})

/** Resumo convertido do DOCX (E3, TD-19): HTML seguro por seção, imagens à parte. */
export const SummarySection = z.object({ id: z.string(), title: z.string(), level: z.number(), html: z.string(), text: z.string(), minutes: z.number() })
export const Summary = z.object({
  ...base, itemCode: z.string(), itemCodes: z.array(z.string()).default([]), title: z.string(),
  sections: z.array(SummarySection).default([]), assetIds: z.array(z.string()).default([]),
  sourceFile: z.string(), sourceHash: z.string(), extractedAt: z.string(), packVersion: z.string(),
})
export const SummaryAsset = z.object({ ...base, itemCode: z.string(), mime: z.string(), width: z.number(), height: z.number(), data: z.string() })

export const UserNote = z.object({
  ...base, summaryId: z.string(), sectionId: z.string().optional(), anchor: z.string().optional(), text: z.string(), highlight: z.string().optional(),
  /** nota = anotação; destaque = trecho marcado; lida = seção marcada como lida; erro = nota do caderno de erros (sectionId = cartão);
   *  posicao = onde a leitura parou (id pos-<resumo>, sectionId = seção no topo, text = fração já rolada dela) — TD-33 */
  kind: z.enum(['nota', 'destaque', 'lida', 'erro', 'posicao']).default('nota'),
})

export const Card = z.object({
  ...base,
  type: z.enum(['qa', 'cloze', 'tf', 'number', 'caso', 'desenho', 'match', 'sequence', 'image_occlusion']),
  front: z.string(), back: z.string(), clozeText: z.string().optional(), mediaId: z.string().optional(),
  mnemonic: z.string().optional(), explanation: z.string().optional(),
  /** esquema visual (SVG simples, sanitizado na exibição) — codificação dupla */
  visual: z.string().optional(),
  itemCode: z.string(), topicId: z.string().optional(), summarySectionId: z.string().optional(),
  source: Source, origin: z.enum(['usuario', 'gerado', 'importado']),
  validation: z.enum(['rascunho', 'validado', 'rejeitado']), tags: z.array(z.string()).default([]), suspended: z.boolean().default(false),
  /** cartão de lacuna criado de um dispositivo de norma (Legislação) */
  provisionId: z.string().optional(),
})

/** Legislação (RF-07, TD-28): norma e dispositivos do texto oficial vigente; versão nova fica pendente até validar. */
export const Norm = z.object({
  ...base, itemCode: z.string(), title: z.string(), kind: z.enum(['lei', 'decreto', 'normam']), versionLabel: z.string(), sourceFile: z.string(),
  textHash: z.string(), status: z.enum(['vigente', 'pendente']), pendingVersionLabel: z.string().optional(), pendingTextHash: z.string().optional(), validatedAt: z.string().optional(),
})
export const Provision = z.object({
  ...base, normId: z.string(), parentId: z.string().optional(),
  type: z.enum(['livro', 'titulo', 'capitulo', 'secao', 'subsecao', 'anexo', 'artigo', 'paragrafo', 'inciso', 'alinea', 'item']),
  label: z.string(), heading: z.string().optional(), text: z.string(), note: z.string().optional(), order: z.number(), revoked: z.boolean().optional(),
  pendingChange: z.enum(['novo', 'alterado', 'removido']).optional(), pendingText: z.string().optional(), pendingNote: z.string().optional(),
  /** quando o texto vigente mudou por validação (cartões de lacuna mais antigos recebem aviso) */
  changedAt: z.string().optional(),
})

/** Banco de questões inéditas (RF-06, TD-30): 5 opções a–e no formato das provas PSCPP. */
export const Question = z.object({
  ...base, itemCode: z.string(), kind: z.enum(['unica', 'afirmativas', 'vf', 'caso', 'ingles']),
  stem: z.string(), statements: z.array(z.string()).optional(), options: z.array(z.string()).length(5), answer: z.number().int().min(0).max(4),
  explanation: z.string(), points: z.number().min(0.1).max(5).default(1), source: Source,
  origin: z.enum(['gerado', 'usuario']), validation: z.enum(['rascunho', 'validado', 'rejeitado']), tags: z.array(z.string()).default([]),
})
/** Questão como entra num simulado (cópia, para a correção não mudar se o banco ou o cartão mudar). */
export const ExamItem = z.object({
  ref: z.string(), from: z.enum(['banco', 'cartao']), itemCode: z.string(), kind: z.string(), stem: z.string(), statements: z.array(z.string()).optional(),
  options: z.array(z.string()).length(5), answer: z.number().int().min(0).max(4), explanation: z.string().default(''), points: z.number(), sourceLabel: z.string().default(''),
})
export const Simulation = z.object({
  ...base, config: z.object({ mode: z.enum(['completa', 'personalizado']), disciplines: z.array(z.string()), count: z.number().int(), minutes: z.number().int() }),
  items: z.array(ExamItem), answers: z.array(z.number().int().min(-1).max(4)), marked: z.array(z.boolean()),
  /** confiança por questão (0 = não informada) — RF-14 */
  confidence: z.array(z.number().int().min(0).max(4)).optional(),
  startedAt: z.string(), deadline: z.string(), finishedAt: z.string().optional(),
  score: z.object({ earned: z.number(), max: z.number(), grade70: z.number(), correct: z.number(), answered: z.number(), durationSec: z.number() }).optional(),
})

export const CardState = z.object({
  ...base, cardId: z.string(), due: z.string(), stability: z.number(), difficulty: z.number(),
  elapsedDays: z.number(), scheduledDays: z.number(), reps: z.number(), lapses: z.number(), learningSteps: z.number().default(0),
  state: z.enum(['new', 'learning', 'review', 'relearning']), lastReview: z.string().optional(),
})

export const ReviewLog = z.object({
  ...base, cardId: z.string(), reviewedAt: z.string(), rating: z.number().int().min(1).max(4), responseMs: z.number(),
  typedAnswer: z.string().optional(), stateBefore: z.string(), sessionId: z.string().optional(),
  /** confiança antes de ver a resposta (RF-14): 1 Chutei · 2 Tenho dúvida · 3 Razoavelmente seguro · 4 Certeza */
  confidence: z.number().int().min(1).max(4).optional(),
})

export const Setting = z.object({
  id: z.literal('settings'),
  hoursPerDay: z.number().min(0.5).max(12),
  studyDays: z.array(z.number().int().min(0).max(6)),
  desiredRetention: z.number().min(0.8).max(0.97),
  newCardsPerDay: z.number().int().min(0).max(200),
  backupReminderDays: z.number().int().min(1).max(60),
  planStartDate: z.string(),
  /** critérios do domínio por item (TD-29); ausente = padrão */
  mastery: z.object({
    consolidAcc: z.number().min(0.5).max(1), consolidDays: z.number().int().min(1).max(30),
    masterAcc: z.number().min(0.5).max(1), masterAttempts: z.number().int().min(1).max(200), masterDays: z.number().int().min(1).max(60),
    masterSpanDays: z.number().int().min(0).max(365), masterRetention: z.number().min(0.5).max(0.99),
  }).optional(),
  updatedAt: z.string(),
})

export const BackupMeta = z.object({ id: z.literal('meta'), lastExportAt: z.string().optional(), lastImportAt: z.string().optional(), schemaVersion: z.number() })

export type TSetting = z.infer<typeof Setting>
export type TBackupMeta = z.infer<typeof BackupMeta>

/**
 * Conteúdo estruturado de estudo (V3, TD-39): RIPEAM visual (E16), desenhos com partes numeradas (E17) e mapa de conhecimento (E18).
 * Só no repositório privado; `data` é validado por tipo no domínio (domain/ripeam.ts etc.).
 */
export const Content = z.object({
  ...base, kind: z.enum(['ripeam', 'diagrama', 'conceito']), itemCode: z.string(), title: z.string(),
  data: z.record(z.string(), z.unknown()), source: Source,
  validation: z.enum(['rascunho', 'validado', 'rejeitado']).default('validado'), tags: z.array(z.string()).default([]),
})
export type TContent = z.infer<typeof Content>

/** Tabelas versionadas no backup e seus esquemas. */
export const TABLE_SCHEMAS = {
  disciplines: Discipline,
  bibItems: BibItem,
  topics: Topic,
  planVersions: PlanVersion,
  planWeeks: PlanWeek,
  planItems: PlanItem,
  studySessions: StudySession,
  summaries: Summary,
  summaryAssets: SummaryAsset,
  userNotes: UserNote,
  cards: Card,
  cardStates: CardState,
  reviewLogs: ReviewLog,
  norms: Norm,
  provisions: Provision,
  questions: Question,
  simulations: Simulation,
  contents: Content,
  settings: Setting,
  meta: BackupMeta,
} as const

export type TableName = keyof typeof TABLE_SCHEMAS
export const TABLE_NAMES = Object.keys(TABLE_SCHEMAS) as TableName[]

/** Tabelas que contam como "dados de estudo" (para o lembrete de backup). */
export const STUDY_TABLES: TableName[] = ['studySessions', 'cards', 'reviewLogs', 'userNotes', 'planItems', 'simulations']
