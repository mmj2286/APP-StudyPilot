import { render, screen } from '@testing-library/react'
import { CardExtras, CardFront } from '../src/features/study/CardView'
import type { TCard } from '../src/data/cards'

const base = { id: 'x', createdAt: '', updatedAt: '', itemCode: 'IV-3', source: { itemCode: 'IV-3', locator: 'R › S' }, origin: 'gerado' as const, validation: 'validado' as const, tags: [] as string[], suspended: false }

describe('Cartões com técnicas de memorização (TD-24)', () => {
  it('caso prático e esboço mostram a instrução na frente', () => {
    render(<CardFront card={{ ...base, type: 'caso', front: 'Navio encalha…', back: 'IAFN' } as TCard} />)
    expect(screen.getByText(/Caso prático/)).toBeInTheDocument()
    render(<CardFront card={{ ...base, type: 'desenho', front: 'Luzes do navio sem governo', back: '2 encarnadas' } as TCard} />)
    expect(screen.getByText(/Esboce no papel/)).toBeInTheDocument()
  })
  it('verso: "Para lembrar", "Por quê" e esquema SVG sem scripts', () => {
    const svg = '<svg viewBox="0 0 10 10"><script>alert(1)</script><circle cx="5" cy="5" r="4" onclick="x()"/><a href="http://x"><text>t</text></a></svg>'
    const { container } = render(<CardExtras card={{ ...base, type: 'qa', front: 'f', back: 'b', mnemonic: 'COLÍRIO', explanation: 'porque sim', visual: svg } as TCard} />)
    expect(screen.getByText('COLÍRIO')).toBeInTheDocument()
    expect(screen.getByText(/porque sim/)).toBeInTheDocument()
    expect(container.querySelector('svg circle')).not.toBeNull()
    expect(container.innerHTML).not.toMatch(/script|onclick|href/)
  })
})
