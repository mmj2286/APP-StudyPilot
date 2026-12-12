import { describe, expect, it } from 'vitest'
import { buildErrorBook, openSince } from '../src/domain/errors'

const at = (d: string, h = 12) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString()

describe('caderno de erros (RF-09)', () => {
  it('só entram cartões com "Errei"; conta erros e guarda a última resposta digitada', () => {
    const book = buildErrorBook([
      { cardId: 'a', reviewedAt: at('2027-01-04'), rating: 1, typedAnswer: 'avanço' },
      { cardId: 'a', reviewedAt: at('2027-01-05'), rating: 1, typedAnswer: '' },
      { cardId: 'b', reviewedAt: at('2027-01-04'), rating: 3 },
    ])
    expect(book).toHaveLength(1)
    expect(book[0]).toMatchObject({ cardId: 'a', count: 2, given: 'avanço', status: 'aberto', recurrent: true })
  })

  it('resolve com acertos em 2 dias diferentes depois do último erro', () => {
    const base = [{ cardId: 'a', reviewedAt: at('2027-01-04', 9), rating: 1 }]
    const sameDay = buildErrorBook([...base, { cardId: 'a', reviewedAt: at('2027-01-04', 10), rating: 3 }, { cardId: 'a', reviewedAt: at('2027-01-04', 11), rating: 4 }])
    expect(sameDay[0]!.status).toBe('aberto')
    const twoDays = buildErrorBook([...base, { cardId: 'a', reviewedAt: at('2027-01-04', 10), rating: 3 }, { cardId: 'a', reviewedAt: at('2027-01-06'), rating: 3 }])
    expect(twoDays[0]!.status).toBe('resolvido')
    expect(twoDays[0]!.recurrent).toBe(false)
  })

  it('"Difícil" não conta como acerto; novo erro reabre; registros apagados são ignorados', () => {
    const book = buildErrorBook([
      { cardId: 'a', reviewedAt: at('2027-01-04'), rating: 1 },
      { cardId: 'a', reviewedAt: at('2027-01-05'), rating: 2 },
      { cardId: 'a', reviewedAt: at('2027-01-06'), rating: 3 },
      { cardId: 'a', reviewedAt: at('2027-01-07'), rating: 3 },
      { cardId: 'a', reviewedAt: at('2027-01-08'), rating: 1 },
      { cardId: 'c', reviewedAt: at('2027-01-08'), rating: 1, deletedAt: at('2027-01-08') },
    ])
    expect(book).toHaveLength(1)
    expect(book[0]).toMatchObject({ status: 'aberto', count: 2, okDaysAfter: 0 })
  })

  it('openSince filtra por dia local do último erro', () => {
    const book = buildErrorBook([
      { cardId: 'a', reviewedAt: at('2027-01-01'), rating: 1 },
      { cardId: 'b', reviewedAt: at('2027-01-06'), rating: 1 },
    ])
    expect(openSince(book, '2027-01-05').map((e) => e.cardId)).toEqual(['b'])
  })
})

import { useTestDb } from '../src/data/db'
import { recordReview, saveCard } from '../src/data/cards'
import { errorBook, errorNotes, saveErrorNote } from '../src/data/errors'

describe('caderno de erros com o banco', () => {
  it('"Errei" numa sessão entra no caderno; nota salva e apagada por exclusão lógica', async () => {
    useTestDb(`errs-${Math.random()}`)
    const card = await saveCard({ type: 'qa', front: 'F?', back: 'B', itemCode: 'I-1', origin: 'usuario', validation: 'validado', source: { itemCode: 'I-1', locator: 'teste' } })
    await recordReview(card.id, 1, 3000, 's1', 'minha resposta')
    const book = await errorBook()
    expect(book).toHaveLength(1)
    expect(book[0]).toMatchObject({ cardId: card.id, given: 'minha resposta', status: 'aberto' })
    await saveErrorNote(card.id, ' confundi ')
    expect((await errorNotes()).get(card.id)).toBe('confundi')
    await saveErrorNote(card.id, '')
    expect((await errorNotes()).has(card.id)).toBe(false)
  })
})
