import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { useTestDb } from '../src/data/db'
import { saveCard, statesMap } from '../src/data/cards'
import { SessionPage } from '../src/features/study/SessionPage'
import { ValidatePage } from '../src/features/study/ValidatePage'
import { StudyPage } from '../src/features/study/StudyPage'

const src = { itemCode: 'I-1', locator: 'Resumo › Seção' }
const at = (path: string, el: React.ReactNode, route: string) => render(<MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={el} /></Routes></MemoryRouter>)

describe('Estudar (E4)', () => {
  it('sessão: frente → resposta → nota grava estado; cartão novo errado volta na fila', async () => {
    const db = useTestDb(`ses-${Math.random()}`)
    await saveCard({ id: 'c1', type: 'cloze', front: 'Validade de {{3 anos}}', back: '3 anos', itemCode: 'I-1', source: src })
    at('/estudar/sessao?min=5', <SessionPage />, '/estudar/sessao')
    expect(await screen.findByText('Validade de […]')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Certeza/ }))
    expect(screen.getByText('3 anos')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Errei/ }))
    await waitFor(async () => expect((await statesMap()).get('c1')?.state).toBe('learning'))
    expect(await db.reviewLogs.count()).toBe(1)
    // voltou para a fila (vence em 1 min) → aparece de novo
    expect(await screen.findByText('Validade de […]')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Chutei/ }))
    expect(screen.getByText(/no máximo como Difícil/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Bom/ }))
    await waitFor(async () => expect(await db.reviewLogs.count()).toBe(2))
    const logs = (await db.reviewLogs.toArray()).sort((a, b) => String(a.reviewedAt).localeCompare(String(b.reviewedAt))) as unknown as { rating: number; confidence?: number }[]
    expect(logs.map((l) => [l.rating, l.confidence])).toEqual([[1, 4], [2, 1]]) // Certeza+Errei = ilusão; Chutei+Bom → Difícil
  })

  it('validação: aprovar e rejeitar rascunhos', async () => {
    const db = useTestDb(`val-${Math.random()}`)
    await saveCard({ id: 'd1', type: 'qa', front: 'P1?', back: 'R1', itemCode: 'I-1', source: src, validation: 'rascunho', origin: 'gerado' })
    await saveCard({ id: 'd2', type: 'qa', front: 'P2?', back: 'R2', itemCode: 'I-1', source: src, validation: 'rascunho', origin: 'gerado' })
    const now = new Date().toISOString()
    await db.bibItems.put({ id: 'bib-I-1', createdAt: now, updatedAt: now, itemCode: 'I-1', disciplineCode: 'I', title: 'AUTOR – Livro A' } as never)
    at('/estudar/validar', <ValidatePage />, '/estudar/validar')
    expect(await screen.findByText('P1?')).toBeInTheDocument()
    expect(await screen.findByText('AUTOR – Livro A')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Aprovar/ }))
    expect(await screen.findByText('P2?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Rejeitar/ }))
    await waitFor(async () => {
      expect((await db.cards.get('d1'))?.validation).toBe('validado')
      expect((await db.cards.get('d2'))?.validation).toBe('rejeitado')
    })
  })

  it('tela Estudar mostra contagens', async () => {
    useTestDb(`st-${Math.random()}`)
    await saveCard({ type: 'qa', front: 'P?', back: 'R', itemCode: 'I-1', source: src })
    at('/estudar', <StudyPage />, '/estudar')
    expect(await screen.findByRole('link', { name: /Revisar agora \(1\)/ })).toBeInTheDocument()
  })
})
