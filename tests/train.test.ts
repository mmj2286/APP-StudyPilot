import { describe, expect, it } from 'vitest'
import { TRAIN_MAX, trainIds } from '../src/features/study/CardsPage'

describe('treinar item (Meus cartões)', () => {
  it('limita a TRAIN_MAX e não repete cartões', () => {
    const cards = Array.from({ length: 50 }, (_, i) => ({ id: `c${i}` }))
    const ids = trainIds(cards).split(',')
    expect(ids).toHaveLength(TRAIN_MAX)
    expect(new Set(ids).size).toBe(TRAIN_MAX)
  })
  it('com poucos cartões usa todos', () => {
    expect(trainIds([{ id: 'a' }, { id: 'b' }]).split(',').sort()).toEqual(['a', 'b'])
  })
})
