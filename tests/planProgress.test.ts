import { describe, expect, it } from 'vitest'
import { autoStatus, itemProgress, planPace } from '../src/domain/planProgress'
import type { Schedule } from '../src/domain/planSchedule'

describe('andamento do plano (RF-22)', () => {
  it('progresso: metade leitura, metade cartões; concluído com tudo lido e 90% dos cartões', () => {
    expect(itemProgress({ sections: 33, read: 0, cards: 332, seen: 0 }).stage).toBe('nao_iniciado')
    const lendo = itemProgress({ sections: 10, read: 5, cards: 100, seen: 0 })
    expect(lendo.stage).toBe('lendo')
    expect(lendo.pct).toBeCloseTo(0.25)
    const cart = itemProgress({ sections: 33, read: 33, cards: 332, seen: 60 })
    expect(cart.stage).toBe('cartoes')
    expect(cart.pct).toBeCloseTo((1 + 60 / 332 / 0.9) / 2)
    expect(itemProgress({ sections: 33, read: 33, cards: 100, seen: 90 }).stage).toBe('concluido')
    expect(itemProgress({ sections: 0, read: 0, cards: 0, seen: 0 }, 'concluido').pct).toBe(1)
    expect(itemProgress({ sections: 4, read: 4, cards: 0, seen: 0 }).stage).toBe('concluido') // sem cartões: basta ler
  })
  it('status automático nunca rebaixa', () => {
    expect(autoStatus('nao_iniciado', itemProgress({ sections: 2, read: 1, cards: 4, seen: 0 }))).toBe('em_andamento')
    expect(autoStatus('em_andamento', itemProgress({ sections: 2, read: 2, cards: 10, seen: 9 }))).toBe('concluido')
    expect(autoStatus('concluido', itemProgress({ sections: 2, read: 0, cards: 10, seen: 0 }))).toBeNull()
    expect(autoStatus('revisao_necessaria', itemProgress({ sections: 2, read: 2, cards: 10, seen: 10 }))).toBeNull()
  })
  it('ritmo: antes do início tudo que foi feito é adiantamento; depois compara com o previsto até ontem', () => {
    const seg = (id: string, days: string[], m: number) => days.map((date) => ({ itemId: id, date, minutes: m }))
    const sched = {
      weeklyMin: 7 * 100, totalMin: 1000, contentEnd: '2027-01-10', weeks: [],
      entries: [
        { item: { id: 'a', estimatedMin: 600, status: 'em_andamento' }, start: '2027-01-04', end: '2027-01-09', minutes: 600, segments: seg('a', ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09'], 100) },
        { item: { id: 'b', estimatedMin: 400, status: 'nao_iniciado' }, start: '2027-01-10', end: '2027-01-13', minutes: 400, segments: seg('b', ['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13'], 100) },
      ],
    } as unknown as Schedule
    const done = new Map([['a', itemProgress({ sections: 1, read: 1, cards: 10, seen: 9 })]])
    const before = planPace(sched, done, '2026-12-29', '2027-01-04')
    expect(before).toMatchObject({ started: false, expectedMin: 0, doneMin: 600, deltaDays: 6, kind: 'adiantado', doneItems: 1, totalItems: 2 })
    const later = planPace(sched, done, '2027-01-12', '2027-01-04') // previsto 600 + 200
    expect(later).toMatchObject({ expectedMin: 800, deltaMin: -200, deltaDays: -2, kind: 'atrasado' })
    expect(planPace(sched, done, '2027-01-10', '2027-01-04').kind).toBe('em_dia')
  })
})
