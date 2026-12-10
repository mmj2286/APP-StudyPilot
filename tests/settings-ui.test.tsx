import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useTestDb } from '../src/data/db'
import { getSettings } from '../src/data/settings'
import { SettingsPage, parseNumberInput } from '../src/features/settings/SettingsPage'

beforeEach(() => { useTestDb(`ui-${Math.random()}`) })
const renderPage = () => render(<MemoryRouter><SettingsPage /></MemoryRouter>)

describe('Ajustes → Seu ritmo de estudo', () => {
  it('aceita vírgula e limita ao intervalo', () => {
    expect(parseNumberInput('3,5', 0.5, 12, 0.5)).toBe(3.5)
    expect(parseNumberInput('', 0.5, 12, 0.5)).toBeNull()
    expect(parseNumberInput('99', 85, 95, 1)).toBe(95)
    expect(parseNumberInput('3,7', 0.5, 12, 0.5)).toBe(3.5)
  })

  it('apagar e digitar outro número funciona (salva ao sair do campo)', async () => {
    renderPage()
    const input = screen.getByLabelText('Horas por dia') as HTMLInputElement
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '' } })
    expect(input.value).toBe('')
    fireEvent.change(input, { target: { value: '4,5' } })
    fireEvent.blur(input)
    await waitFor(async () => expect((await getSettings()).hoursPerDay).toBe(4.5))
  })

  it('botões − e + alteram e salvam', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar Cartões novos por dia' }))
    await waitFor(async () => expect((await getSettings()).newCardsPerDay).toBe(25))
    await waitFor(() => expect((screen.getByLabelText('Cartões novos por dia') as HTMLInputElement).value).toBe('25'))
  })
})
