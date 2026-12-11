import { buildFromRaw, mergeImport, parseWeekText, summaryPaths, type RawPlan } from '../src/domain/planImport'
import { buildSchedule, moveItem, moveItemToWeek } from '../src/domain/planSchedule'
import { TABLE_SCHEMAS, type TableName } from '../src/schemas/entities'

// Planilha fictícia (sem conteúdo real — art. 9º)
const raw: RawPlan = {
  sourceFile: 'teste.xlsx',
  mapeamento: [
    { materia: 'I', num: 1, nomeMateria: 'Matéria Um', referencia: 'AUTOR – Livro A', capitulos: 'Cap. 1', situacao: '● OK', arquivo: 'OK', prioridade: 'Alta', resumoExistente: '01_X/resumos/A.docx (revisado) + 01_X/resumos/A2.docx' },
    { materia: 'I', num: 2, nomeMateria: 'Matéria Um', referencia: 'NORMAM-999/DPC', prioridade: '—' },
    { materia: 'II', num: 1, nomeMateria: 'Matéria Dois', referencia: 'IMO Res. A.1(1)', situacao: '↔ duplicado' },
  ],
  cronograma: [
    { sem: 1, inicio: '2026-11-16', fim: '2026-11-22', fase: '1', texto: 'I-2 NORMAM-999 (11h)', horasConteudo: 11, horasIngles: 2, horasRevisao: 2 },
    { sem: 2, inicio: '2026-11-23', fim: '2026-11-29', fase: '1', texto: 'I-2 NORMAM-999 (1h); I-1 AUTOR (10h)', horasConteudo: 11, horasIngles: 2, horasRevisao: 2 },
    { sem: 3, inicio: '2026-11-30', fim: '2026-12-06', fase: '1', texto: 'EDITAL (previsto): conferir; I-1 AUTOR (2,5h)', horasConteudo: 3, horasIngles: 2, horasRevisao: 2 },
    { sem: 4, inicio: '2026-12-07', fim: '2026-12-13', fase: '4', texto: 'Questões por matéria', horasConteudo: 0, horasIngles: 2, horasRevisao: 11 },
  ],
}
const NOW = '2026-12-10T22:00:00.000Z'

describe('importação da planilha (E2)', () => {
  it('lê os trechos de cada semana', () => {
    expect(parseWeekText('IV-8 Lei 2.180/1954 (2h); IV-2 NORMAM-204/DPC (ex-NORMAM-08) (5h); EDITAL x')).toEqual([
      { code: 'IV-8', label: 'Lei 2.180/1954', minutes: 120 },
      { code: 'IV-2', label: 'NORMAM-204/DPC (ex-NORMAM-08)', minutes: 300 },
    ])
    expect(summaryPaths('01_X/resumos/A + B.docx (novo) + 01_X/resumos/C.docx (validado); D (rev).docx; ver III-9 – 03_Y/resumos/E.docx'))
      .toEqual(['01_X/resumos/A + B.docx', '01_X/resumos/C.docx', 'D (rev).docx', '03_Y/resumos/E.docx'])
  })

  it('gera entidades válidas, plano original intacto e plano ativo na mesma ordem e horas', () => {
    const { tables, report } = buildFromRaw(raw, NOW)
    for (const [t, rows] of Object.entries(tables)) for (const r of rows!) expect(TABLE_SCHEMAS[t as TableName].safeParse(r).success).toBe(true)
    expect(tables.bibItems).toHaveLength(3)
    expect(tables.bibItems![0]!.summaryFiles).toEqual(['01_X/resumos/A.docx', '01_X/resumos/A2.docx'])
    expect(tables.bibItems!.every((b) => b.status === 'nao_iniciado')).toBe(true)
    expect(tables.planWeeks).toHaveLength(4)
    const ativo = tables.planItems!.filter((p) => p.planVersionId === 'plan-ativo')
    expect(ativo.map((p) => [p.itemCode, p.estimatedMin])).toEqual([['I-2', 720], ['I-1', 750]])
    const plan = tables.planVersions!.find((p) => p.id === 'plan-ativo')!
    expect(plan.milestones).toEqual([{ date: '2026-11-30', text: 'Edital (previsto): conferir' }])
    expect(report.join('\n')).toMatch(/II-1 .*duplicado/)
  })

  it('reimportar preserva o que o usuário editou', () => {
    const first = buildFromRaw(raw, NOW).tables.bibItems!
    const edited = first.map((b) => (b.id === 'bib-I-1' ? { ...b, title: 'Meu título', updatedAt: '2026-12-11T00:00:00Z' } : b))
    const raw2 = structuredClone(raw)
    raw2.mapeamento[0]!.referencia = 'AUTOR – Livro A 2ª ed.'
    raw2.mapeamento[1]!.capitulos = 'Cap. 3'
    raw2.mapeamento.push({ materia: 'II', num: 2, nomeMateria: 'Matéria Dois', referencia: 'Novo' })
    const next = buildFromRaw(raw2, '2027-07-10T00:00:00Z').tables.bibItems!
    const m = mergeImport(edited, next)
    expect(m).toMatchObject({ added: 1, updated: 1, kept: ['bib-I-1'] })
    expect(m.rows.find((r) => r.id === 'bib-I-1')!.title).toBe('Meu título')
    expect(m.rows.find((r) => r.id === 'bib-I-2')!.chaptersRequired).toBe('Cap. 3')
  })
})

describe('plano ativo calculado', () => {
  const plan = { startDate: '2027-01-04', contentHoursPerWeek: 12, finalReviewStart: '2027-03-01', endDate: '2027-03-14' }
  const items = [
    { id: 'a', order: 10, estimatedMin: 720, status: 'nao_iniciado' },
    { id: 'b', order: 20, estimatedMin: 360, status: 'nao_iniciado' },
    { id: 'c', order: 30, estimatedMin: 60, status: 'nao_iniciado', deletedAt: 'x' },
  ]

  it('distribui 12 h/semana a partir de 04/01/2027 e marca as fases', () => {
    const s = buildSchedule(plan, items)
    expect(s.entries.map((e) => [e.item.id, e.start, e.end])).toEqual([['a', '2027-01-04', '2027-01-10'], ['b', '2027-01-11', '2027-01-14']])
    expect(Math.round(s.weeks[0]!.contentMin)).toBe(720)
    expect(s.weeks.map((w) => w.phase)).toEqual(['conteudo', 'conteudo', 'questoes', 'questoes', 'questoes', 'questoes', 'questoes', 'questoes', 'revisao_final', 'revisao_final'])
  })

  it('respeita os dias de estudo escolhidos', () => {
    const s = buildSchedule(plan, items, [1, 2, 3, 4, 5]) // seg–sex
    expect(s.entries[0]!.end).toBe('2027-01-08')
  })

  it('reordenar e mover para outra semana recalculam as datas', () => {
    const s = buildSchedule(plan, items)
    const up = moveItem(items, 'b', -1)
    expect(Object.fromEntries(up)).toEqual({ b: 10, a: 20 })
    const toW1 = moveItemToWeek(items, s, 'b', '2027-01-04')
    expect(toW1.get('b')).toBe(10)
  })

  it('reprogramar: concluídos ficam, o resto recomeça na data escolhida', () => {
    const done = items.map((i) => (i.id === 'a' ? { ...i, status: 'concluido', completedAt: '2027-01-12T10:00:00Z' } : i))
    const s = buildSchedule({ ...plan, resumeDate: '2027-02-01' }, done)
    expect(s.entries.find((e) => e.item.id === 'a')!.start).toBe('2027-01-12')
    expect(s.entries.find((e) => e.item.id === 'b')!.start).toBe('2027-02-01')
  })
})
