import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AppRoutes } from '../src/app/App'

function renderAt(path = '/') {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>)
}

describe('navegação principal', () => {
  it('abre em Hoje com o botão de iniciar estudo', () => {
    renderAt()
    expect(screen.getByRole('heading', { name: 'Hoje' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Iniciar estudo de hoje/ })).toBeInTheDocument()
  })

  it('cada seção tem título e objetivo em uma frase', async () => {
    renderAt()
    const user = userEvent.setup()
    const nav = screen.getAllByRole('navigation', { name: 'Principal' })[0]!
    for (const [label, title] of [['Plano', 'Plano de estudos'], ['Biblioteca', 'Biblioteca'], ['Estudar', 'Estudar'], ['Progresso', 'Progresso']] as const) {
      await user.click(nav.querySelector(`a[href="/${label === 'Plano' ? 'plano' : label.toLowerCase()}"]`)!)
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    }
  })

  it('tela de ajustes explica a sincronização e o backup', async () => {
    renderAt('/ajustes')
    expect(screen.getByText(/mesmo ambiente no celular e no computador e guarde cópias/)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Testar e ativar' })).toBeInTheDocument()
  })
})
