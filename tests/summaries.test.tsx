import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { useTestDb } from '../src/data/db'
import { sanitizeSummary } from '../src/lib/sanitize'
import { markText } from '../src/lib/marks'
import { splitFiles } from '../src/lib/projectFolder'
import { addHighlight, notesFor, readCounts, searchSummaries, setSectionRead } from '../src/data/summaries'
import { ReaderPage } from '../src/features/reader/ReaderPage'
import { Summary } from '../src/schemas/entities'

const NOW = '2026-12-10T00:00:00Z'
// conteúdo fictício (art. 9º)
const summary = Summary.parse({
  id: 'sum-teste', createdAt: NOW, updatedAt: NOW, itemCode: 'IV-9', itemCodes: ['IV-9'], title: 'Resumo de teste',
  sourceFile: '04_X/resumos/teste.docx', sourceHash: 'abc', extractedAt: NOW, packVersion: 't',
  sections: [
    { id: 's01', title: 'CAPÍTULO 1', level: 1, minutes: 1, text: 'Prazo de navegação é de 30 dias', html: '<p>Prazo de <strong>navegação</strong> é de <span style="color:#FF0000">30 dias</span></p>' },
    { id: 's02', title: 'CAPÍTULO 2', level: 1, minutes: 1, text: 'Outro assunto', html: '<p>Outro assunto</p>' },
  ],
})

describe('resumos (E3)', () => {
  it('sanitiza: só formatação e cor', () => {
    const out = sanitizeSummary('<p onclick="x()" style="color:#FF0000;position:fixed">a<script>alert(1)</script><img src="http://x" data-asset="img-1"></p>')
    expect(out).toContain('style="color:#FF0000"')
    expect(out).not.toMatch(/onclick|script|position|http:/)
    expect(out).toContain('data-asset="img-1"')
  })

  it('destaca texto que atravessa negrito e cor', () => {
    const div = document.createElement('div')
    div.innerHTML = sanitizeSummary(summary.sections[0]!.html)
    const marks = markText(div, 'de navegação é de 30', 'hl-user')
    expect(marks.length).toBe(4)
    expect(marks.map((m) => m.textContent).join('')).toBe('de navegação é de 30')
    expect(markText(div, 'NAVEGACAO', 'sr', { all: true, caseInsensitive: true })).toHaveLength(1)
  })

  it('caminhos de PDF com vários volumes', () => {
    expect(splitFiles('01_M/livros/PNA - Volume 2.pdf')).toEqual(['01_M/livros/PNA - Volume 2.pdf'])
    expect(splitFiles('01_M/livros/A.pdf / B.pdf')).toEqual(['01_M/livros/A.pdf', '01_M/livros/B.pdf'])
  })

  it('seções lidas, destaques e busca sem acento', async () => {
    const db = useTestDb(`sum-${Math.random()}`)
    await db.summaries.put(summary)
    await setSectionRead('sum-teste', 's01', true)
    await addHighlight('sum-teste', 's01', '30 dias')
    expect((await readCounts()).get('sum-teste')).toBe(1)
    await setSectionRead('sum-teste', 's01', false)
    expect((await readCounts()).get('sum-teste')).toBeUndefined()
    expect(await db.userNotes.count()).toBe(2) // desmarcar é exclusão lógica
    const hits = await searchSummaries('navegacao')
    expect(hits[0]).toMatchObject({ summaryId: 'sum-teste', sectionId: 's01' })
  })

  it('leitor: mostra seções, marca como lida e salva nota', async () => {
    const db = useTestDb(`rd-${Math.random()}`)
    await db.summaries.put(summary)
    render(<MemoryRouter initialEntries={['/resumo/sum-teste']}><Routes><Route path="/resumo/:id" element={<ReaderPage />} /></Routes></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Resumo de teste' })).toBeInTheDocument()
    expect(screen.getByText(/^0 de 2 seções lidas/)).toBeInTheDocument()
    const sec = document.getElementById('sec-s01')!
    await waitFor(() => expect(sec.querySelector('.summary')!.textContent).toContain('30 dias'))
    fireEvent.click(within(sec).getByRole('button', { name: 'Marcar como lida' }))
    expect(await screen.findByText(/^1 de 2 seções lidas/)).toBeInTheDocument()
    fireEvent.click(within(sec).getByRole('button', { name: 'Nota' }))
    fireEvent.change(within(sec).getByLabelText('Nova nota'), { target: { value: 'Cai muito em prova' } })
    fireEvent.click(within(sec).getByRole('button', { name: 'Salvar nota' }))
    await waitFor(async () => expect((await notesFor('sum-teste')).some((n) => n.kind === 'nota' && n.text === 'Cai muito em prova')).toBe(true))
  })
})
