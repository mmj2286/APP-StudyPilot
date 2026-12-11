/** Gera tests-e2e/fixtures/backup.json com dados FICTÍCIOS (art. 9º) para os testes ponta a ponta. */
import { writeFileSync } from 'node:fs'
import { buildFromRaw, type RawPlan } from '../src/domain/planImport'
import { SCHEMA_VERSION } from '../src/data/db'

const now = '2026-12-01T10:00:00.000Z'
const raw: RawPlan = {
  sourceFile: 'ficticio.xlsx',
  mapeamento: [
    { materia: 'I', num: 1, nomeMateria: 'Matéria Exemplo', referencia: 'AUTOR – Livro Fictício', capitulos: 'Cap. 1', prioridade: 'Alta', resumoExistente: '01_X/resumos/ficticio.docx' },
    { materia: 'I', num: 2, nomeMateria: 'Matéria Exemplo', referencia: 'NORMA-000 Fictícia', situacao: '● Falta', comoObter: 'Comprar' },
  ],
  cronograma: [
    { sem: 1, inicio: '2026-11-16', fim: '2026-11-22', fase: '1', texto: 'I-1 AUTOR (10h); I-2 NORMA (2h)', horasConteudo: 12, horasIngles: 2, horasRevisao: 2 },
  ],
}
const { tables } = buildFromRaw(raw, now)
const stamp = { createdAt: now, updatedAt: now }
const src = { itemCode: 'I-1', locator: 'Livro Fictício › Seção A', file: '01_X/resumos/ficticio.docx' }
const backup = {
  app: 'studypilot', kind: 'backup', schemaVersion: SCHEMA_VERSION, exportedAt: now,
  tables: {
    ...tables,
    summaries: [{
      id: 'sum-ficticio', ...stamp, itemCode: 'I-1', itemCodes: ['I-1'], title: 'Livro Fictício', assetIds: [],
      sourceFile: '01_X/resumos/ficticio.docx', sourceHash: 'x', extractedAt: now, packVersion: 'e2e',
      sections: [
        { id: 's01', title: 'SEÇÃO A', level: 1, minutes: 1, text: 'O prazo fictício é de 30 dias.', html: '<p>O prazo fictício é de <strong><span style="color:#FF0000">30 dias</span></strong>.</p>' },
        { id: 's02', title: 'SEÇÃO B', level: 1, minutes: 1, text: 'Outra informação de teste.', html: '<p>Outra informação de teste.</p>' },
      ],
    }],
    cards: [
      { id: 'c-due', ...stamp, type: 'qa', front: 'Pergunta vencida?', back: 'Resposta vencida', itemCode: 'I-1', source: src, origin: 'usuario', validation: 'validado', tags: [], suspended: false },
      { id: 'c-new', ...stamp, type: 'cloze', front: 'O prazo é de {{30 dias}}', back: '30 dias', itemCode: 'I-1', source: src, summarySectionId: 'sum-ficticio#s01', origin: 'usuario', validation: 'validado', tags: [], suspended: false },
      { id: 'c-draft1', ...stamp, type: 'qa', front: 'Rascunho um?', back: 'R1', itemCode: 'I-1', source: src, origin: 'gerado', validation: 'rascunho', tags: [], suspended: false },
      { id: 'c-draft2', ...stamp, type: 'qa', front: 'Rascunho dois?', back: 'R2', itemCode: 'I-1', source: src, origin: 'gerado', validation: 'rascunho', tags: [], suspended: false },
    ],
    cardStates: [{
      id: 'st-c-due', ...stamp, cardId: 'c-due', due: '2026-12-02T10:00:00.000Z', stability: 3, difficulty: 5, elapsedDays: 0, scheduledDays: 3,
      reps: 2, lapses: 0, learningSteps: 0, state: 'review', lastReview: '2026-11-29T10:00:00.000Z',
    }],
  },
}
writeFileSync(new URL('./fixtures/backup.json', import.meta.url), JSON.stringify(backup, null, 1))
console.log('ok')
