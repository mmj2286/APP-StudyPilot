import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useTestDb } from '../src/data/db'
import { buildFromRaw, type RawPlan } from '../src/domain/planImport'
import { LibraryPage } from '../src/features/library/LibraryPage'
import { PlanPage } from '../src/features/plan/PlanPage'
import type { TableName } from '../src/schemas/entities'

const raw: RawPlan = {
  sourceFile: 't.xlsx',
  mapeamento: [
    { materia: 'I', num: 1, nomeMateria: 'Matéria Um', referencia: 'AUTOR – Livro A', resumoExistente: 'r/A.docx', prioridade: 'Alta' },
    { materia: 'I', num: 2, nomeMateria: 'Matéria Um', referencia: 'NORMAM-999/DPC', situacao: '● Falta', comoObter: 'Comprar' },
    { materia: 'II', num: 1, nomeMateria: 'Matéria Dois', referencia: 'Livro B' },
  ],
  cronograma: [
    { sem: 1, inicio: '2026-11-16', fim: '2026-11-22', fase: '1', texto: 'I-1 AUTOR (11h)', horasConteudo: 11, horasIngles: 2, horasRevisao: 2 },
    { sem: 2, inicio: '2026-11-23', fim: '2026-11-29', fase: '1', texto: 'I-2 NORMAM (6h); II-1 Livro B (5h)', horasConteudo: 11, horasIngles: 2, horasRevisao: 2 },
  ],
}

async function seed() {
  const db = useTestDb(`pui-${Math.random()}`)
  const { tables } = buildFromRaw(raw, '2026-12-10T00:00:00Z')
  for (const [t, rows] of Object.entries(tables)) await db.table_(t as TableName).bulkPut(rows as never[])
  return db
}
const wrap = (el: React.ReactNode) => render(<MemoryRouter>{el}</MemoryRouter>)

describe('Biblioteca (E2)', () => {
  it('lista por matéria, mostra cobertura e edita um item', async () => {
    const db = await seed()
    wrap(<LibraryPage />)
    expect(await screen.findByText('AUTOR – Livro A')).toBeInTheDocument()
    expect(screen.getByText('Matéria Um')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Sem resumo' }))
    await waitFor(() => expect(screen.queryByText('AUTOR – Livro A')).not.toBeInTheDocument())
    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))
    fireEvent.click(await screen.findByText('AUTOR – Livro A'))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Obra / referência'), { target: { value: 'AUTOR – Livro A, 5ª ed.' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }))
    await waitFor(async () => expect((await db.bibItems.get('bib-I-1'))?.title).toBe('AUTOR – Livro A, 5ª ed.'))
    const row = await db.bibItems.get('bib-I-1')
    expect(row!.updatedAt).not.toBe(row!.importedAt) // marcado como editado → reimportação preserva
  })

  it('arquiva sem apagar', async () => {
    const db = await seed()
    wrap(<LibraryPage />)
    fireEvent.click(await screen.findByText('Livro B'))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Arquivar item/ }))
    await waitFor(async () => expect((await db.bibItems.get('bib-II-1'))?.deletedAt).toBeTruthy())
    expect(await db.bibItems.count()).toBe(3)
  })
})

describe('Plano (E2)', () => {
  it('mostra semanas a partir de 04/01/2027 e reordena', async () => {
    const db = await seed()
    wrap(<PlanPage />)
    expect(await screen.findByText(/Semana 1/)).toBeInTheDocument()
    expect(screen.getByText('04/01/27')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Ordem' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Subir Livro B' }))
    await waitFor(async () => {
      const items = (await db.planItems.where('planVersionId').equals('plan-ativo').toArray()).sort((a, b) => (a.order as number) - (b.order as number))
      expect(items.map((i) => i.itemCode)).toEqual(['I-1', 'II-1', 'I-2'])
    })
    const plan = await db.planVersions.get('plan-ativo')
    expect((plan!.history as { text: string }[]).at(-1)!.text).toMatch(/Livro B subiu/)
    expect((await db.planItems.where('planVersionId').equals('plan-original').count())).toBe(3) // original intacto
  })

  it('muda a situação e as horas de um item', async () => {
    const db = await seed()
    wrap(<PlanPage />)
    fireEvent.click((await screen.findAllByRole('button', { name: /AUTOR/ }))[0]!)
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Concluído' }))
    await waitFor(async () => expect((await db.planItems.get('ativo-I-1'))?.status).toBe('concluido'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Aumentar Horas previstas' }))
    await waitFor(async () => expect((await db.planItems.get('ativo-I-1'))?.estimatedMin).toBe(690))
  })
})
