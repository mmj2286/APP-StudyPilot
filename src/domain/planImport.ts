import type { TableName } from '../schemas/entities'
import { canonicalStringify } from '../sync/canonical'

/** Formato intermediário gerado por tools/extract_plan.py (fica em tools/out/, fora do Git). */
export type RawPlan = {
  sourceFile: string
  mapeamento: {
    materia: string; num: number; nomeMateria: string; referencia: string; capitulos?: string | null; situacao?: string | null
    arquivo?: string | null; arquivoProjeto?: string | null; resumo?: string | null; resumoExistente?: string | null
    comoObter?: string | null; acao?: string | null; prioridade?: string | null; inicioPrevisto?: string | null; pdfs?: string[]
  }[]
  cronograma: { sem: number; inicio: string; fim: string; fase: string; texto: string; horasConteudo: number; horasIngles: number; horasRevisao: number }[]
}

export const ACTIVE_START = '2027-01-04'
export const ACTIVE_FINAL_REVIEW = '2027-10-25'
export const ACTIVE_END = '2027-11-07'
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

export type Row = Record<string, unknown> & { id: string }
export type ImportResult = { tables: Partial<Record<TableName, Row[]>>; report: string[] }

const clean = (v?: string | null) => {
  const s = (v ?? '').toString().trim()
  return s && s !== '—' && s !== '-' ? s : undefined
}

/** "IV-8 Lei 2.180/1954 (2h); ..." → [{code, label, minutes}] */
export function parseWeekText(text: string): { code: string; label: string; minutes: number }[] {
  const out: { code: string; label: string; minutes: number }[] = []
  for (const part of text.split(';')) {
    const m = part.trim().match(/^([IVX]+-\d+)\s+(.*)\((\d+(?:[.,]\d+)?)\s*h\)\s*$/)
    if (m) out.push({ code: m[1]!, label: m[2]!.trim(), minutes: Math.round(Number(m[3]!.replace(',', '.')) * 60) })
  }
  return out
}

export function classifyType(ref: string): string {
  if (/^(NORMAM|Lei |LC |Decreto|Portaria|MD\d)/i.test(ref)) return 'norma'
  if (/^IMO|^ONU|^SOLAS|Res\.|Circ\./i.test(ref)) return 'imo'
  if (/^PIANC/i.test(ref)) return 'relatorio'
  if (/Publica|Serviço|Política/i.test(ref)) return 'publicacao'
  return 'livro'
}

/** Caminhos de .docx citados na planilha (nomes podem conter "+"; separadores: ";" e " + "). */
export function summaryPaths(text?: string | null): string[] {
  if (!text) return []
  return [...text.matchAll(/[^;]*?\.docx/gi)].map((m) => {
    const piece = m[0]
    const folder = piece.match(/0\d_[^/;]+\/resumos\/.*$/)
    return (folder ? folder[0] : piece.replace(/^[\s+;–-]*/, '')).trim()
  }).filter(Boolean)
}

/** Monta todas as entidades a partir da planilha (função pura, usada pela ferramenta e pelos testes). */
export function buildFromRaw(raw: RawPlan, now: string): ImportResult {
  const stamp = { createdAt: now, updatedAt: now, importedAt: now }
  const report: string[] = []

  const discMap = new Map<string, string>()
  for (const r of raw.mapeamento) if (!discMap.has(r.materia)) discMap.set(r.materia, r.nomeMateria)
  const disciplines = [...discMap].map(([code, name]) => ({ id: `disc-${code}`, ...stamp, code, name, order: ROMAN.indexOf(code) + 1 || 99 }))

  const bibItems = raw.mapeamento.map((r, i) => {
    const itemCode = `${r.materia}-${r.num}`
    const material = [clean(r.situacao), clean(r.arquivo)].filter(Boolean).join(' · ')
    return {
      id: `bib-${itemCode}`, ...stamp, itemCode, disciplineCode: r.materia, title: r.referencia.trim(), type: classifyType(r.referencia.trim()),
      chaptersRequired: clean(r.capitulos), bookFile: clean(r.arquivoProjeto), bookFiles: r.pdfs ?? [], summaryFiles: summaryPaths(r.resumoExistente),
      priority: clean(r.prioridade), editalVersion: '2026', order: (i + 1) * 10, status: 'nao_iniciado',
      materialStatus: material || undefined, howToGet: clean(r.comoObter), action: clean(r.acao),
    }
  })
  const codes = new Set(bibItems.map((b) => b.itemCode))

  // Plano original (imutável)
  const first = raw.cronograma[0]
  const original = {
    id: 'plan-original', ...stamp, kind: 'original', startDate: first?.inicio ?? ACTIVE_START, weeklyHours: 15,
    createdFrom: raw.sourceFile, notes: 'Cronograma da planilha, guardado como veio.', milestones: [], history: [],
  }
  const planWeeks: Row[] = []
  const planItems: Row[] = []
  const totals = new Map<string, number>()
  const firstSeen: string[] = []
  const milestones: { date: string; text: string }[] = []
  for (const w of raw.cronograma) {
    const weekId = `orig-w${String(w.sem).padStart(2, '0')}`
    planWeeks.push({
      id: weekId, ...stamp, planVersionId: 'plan-original', weekNumber: w.sem, start: w.inicio, end: w.fim, phase: w.fase,
      originalText: w.texto, hoursContent: w.horasConteudo ?? 0, hoursEnglish: w.horasIngles ?? 0, hoursReview: w.horasRevisao ?? 0,
    })
    parseWeekText(w.texto).forEach((p, k) => {
      if (!codes.has(p.code)) report.push(`Cronograma sem. ${w.sem}: item ${p.code} não existe no Mapeamento.`)
      planItems.push({
        id: `${weekId}-${String(k + 1).padStart(2, '0')}`, ...stamp, planVersionId: 'plan-original', weekId, itemCode: p.code, title: p.label,
        activityType: 'leitura', plannedDate: w.inicio, estimatedMin: p.minutes, actualMin: 0, status: 'nao_iniciado', order: k + 1,
      })
      if (!totals.has(p.code)) firstSeen.push(p.code)
      totals.set(p.code, (totals.get(p.code) ?? 0) + p.minutes)
    })
    const ed = w.texto.match(/EDITAL[^;]*/)
    if (ed) milestones.push({ date: w.inicio, text: ed[0].replace(/^EDITAL\s*/, 'Edital ').trim() })
  }

  // Plano ativo: um item por obra, mesma ordem e horas; datas calculadas no app
  const active = {
    id: 'plan-ativo', ...stamp, kind: 'ativo', startDate: ACTIVE_START, weeklyHours: 21, contentHoursPerWeek: 12,
    createdFrom: 'plan-original', finalReviewStart: ACTIVE_FINAL_REVIEW, endDate: ACTIVE_END,
    notes: 'Cópia do Cronograma rebaseada para 04/01/2027: 12 h/semana de conteúdo novo (dos 21 h), mesma ordem e horas por item.',
    milestones, history: [{ at: now, text: 'Plano criado a partir da planilha.' }],
  }
  const titleOf = new Map<string, string>()
  for (const it of planItems) if (!titleOf.has(it.itemCode as string)) titleOf.set(it.itemCode as string, it.title as string)
  firstSeen.forEach((code, k) => {
    planItems.push({
      id: `ativo-${code}`, ...stamp, planVersionId: 'plan-ativo', itemCode: code, title: titleOf.get(code), activityType: 'leitura',
      plannedDate: ACTIVE_START, estimatedMin: totals.get(code)!, actualMin: 0, status: 'nao_iniciado', order: (k + 1) * 10,
    })
  })

  for (const b of bibItems) if (!totals.has(b.itemCode)) report.push(`Item ${b.itemCode} (${b.title}) não aparece no Cronograma${b.materialStatus?.includes('duplicado') ? ' — duplicado, conta uma vez só' : ''}.`)
  const totalH = [...totals.values()].reduce((a, b) => a + b, 0) / 60
  report.unshift(`${disciplines.length} matérias, ${bibItems.length} itens, ${raw.cronograma.length} semanas originais, ${firstSeen.length} itens no plano ativo (${totalH} h de conteúdo).`)

  return { tables: { disciplines, bibItems, planVersions: [original, active], planWeeks, planItems }, report }
}

/**
 * Junta a importação nova com o que já existe (repositório de dados):
 * registro intocado pelo usuário (updatedAt == importedAt) é atualizado; editado no app é preservado.
 */
export function mergeImport(existing: Row[], incoming: Row[]): { rows: Row[]; added: number; updated: number; kept: string[] } {
  const byId = new Map(existing.map((r) => [r.id, r]))
  let added = 0
  let updated = 0
  const kept: string[] = []
  for (const r of incoming) {
    const old = byId.get(r.id)
    if (!old) {
      byId.set(r.id, r)
      added++
    } else if (old.importedAt && old.updatedAt === old.importedAt) {
      const { createdAt } = old
      if (canonicalStringify({ ...old, createdAt: 0, updatedAt: 0, importedAt: 0, history: 0 }) !== canonicalStringify({ ...r, createdAt: 0, updatedAt: 0, importedAt: 0, history: 0 })) {
        byId.set(r.id, { ...r, createdAt })
        updated++
      }
    } else kept.push(r.id)
  }
  return { rows: [...byId.values()], added, updated, kept }
}
