import { describe, expect, it } from 'vitest'
import { calibrate, capGrade, confFlags, quadrant, type CLog } from '../src/domain/confidence'
import { buildErrorBook } from '../src/domain/errors'
import { useTestDb } from '../src/data/db'
import { saveCard, recordReview } from '../src/data/cards'
import { db } from '../src/data/db'

const L = (cardId: string, at: string, rating: number, confidence?: number): CLog => ({ cardId, reviewedAt: `${at}T10:00:00.000Z`, rating, confidence })

describe('índice de confiança (RF-14)', () => {
  it('quadrantes', () => {
    expect(quadrant(true, 4)).toBe('dominio')
    expect(quadrant(true, 3)).toBe('dominio')
    expect(quadrant(true, 2)).toBe('fragil')
    expect(quadrant(true, 1)).toBe('fragil')
    expect(quadrant(false, 1)).toBe('lacuna')
    expect(quadrant(false, 2)).toBe('lacuna')
    expect(quadrant(false, 3)).toBe('ilusao')
    expect(quadrant(false, 4)).toBe('ilusao')
  })

  it('nota limitada pela confiança', () => {
    expect(capGrade(4, 1)).toBe(2)
    expect(capGrade(3, 1)).toBe(2)
    expect(capGrade(1, 1)).toBe(1)
    expect(capGrade(4, 2)).toBe(3)
    expect(capGrade(4, 3)).toBe(4)
    expect(capGrade(4, undefined)).toBe(4)
  })

  it('calibração ignora respostas sem confiança e apagadas', () => {
    const c = calibrate([L('a', '2027-01-01', 3, 4), L('b', '2027-01-01', 1, 4), L('c', '2027-01-01', 3, 1), L('d', '2027-01-01', 3), { ...L('e', '2027-01-01', 1, 4), deletedAt: 'x' }])
    expect(c.n).toBe(3)
    expect(c.quadrants).toEqual({ dominio: 1, fragil: 1, lacuna: 0, ilusao: 1 })
    expect(c.levels.find((l) => l.conf === 4)!.acc).toBe(0.5)
    expect(c.levels.find((l) => l.conf === 2)!.acc).toBeNull()
    expect(c.bias).toBeCloseTo(((0.5 - 0.95) * 2 + (1 - 0.25)) / 3)
    expect(calibrate([]).bias).toBeNull()
  })

  it('ilusão persiste até acertar com segurança; frágil só se recente', () => {
    const now = new Date('2027-01-20T12:00:00Z')
    const f = confFlags([
      L('a', '2027-01-10', 1, 4), L('a', '2027-01-12', 3, 2), // acertou mas em dúvida → ainda ilusão e frágil
      L('b', '2027-01-10', 1, 3), L('b', '2027-01-11', 3, 4), // corrigida
      L('c', '2027-01-01', 3, 1), // frágil antigo (>14 dias)
      L('d', '2027-01-15', 3, 1), L('e', '2027-01-15', 1, 2), // frágil recente; lacuna
    ], now)
    expect([...f.illusion].sort()).toEqual(['a'])
    expect([...f.fragile].sort()).toEqual(['a', 'd'])
  })

  it('caderno de erros marca "errou com certeza" e põe primeiro', () => {
    const book = buildErrorBook([
      { cardId: 'x', reviewedAt: '2027-01-10T10:00:00Z', rating: 1, confidence: 4 },
      { cardId: 'y', reviewedAt: '2027-01-11T10:00:00Z', rating: 1, confidence: 1 },
      { cardId: 'z', reviewedAt: '2027-01-12T10:00:00Z', rating: 1 },
    ])
    expect(book.map((e) => `${e.cardId}:${e.sure}`)).toEqual(['x:true', 'z:false', 'y:false'])
  })

  it('cartão grava a confiança e limita a nota', async () => {
    useTestDb(`conf-${Math.random()}`)
    const c = await saveCard({ type: 'qa', front: 'F', back: 'B', itemCode: 'IV-9', source: { itemCode: 'IV-9', locator: 'x' }, validation: 'validado' })
    const r = await recordReview(c.id, 4, 1000, 's1', undefined, 1)
    expect(r.grade).toBe(2)
    const logs = await db.reviewLogs.toArray()
    expect(logs[0]).toMatchObject({ rating: 2, confidence: 1 })
  })
})
