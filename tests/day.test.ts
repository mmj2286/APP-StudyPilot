import { splitDay, totals, missedYesterday, extraHoursToSplit, itemsOn, fmtMin } from '../src/domain/day'
import { buildSchedule } from '../src/domain/planSchedule'

const S = (start: string, durationMin: number) => ({ start, end: start, durationMin })

describe('dia de estudo (E5)', () => {
  it('divide o tempo nos 4 blocos', () => {
    expect(splitDay(180).map((b) => b.min)).toEqual([20, 90, 40, 30])
    expect(splitDay(30).map((b) => b.key)).toEqual(['revisao', 'conteudo'])
    const d = splitDay(150)
    expect(d.reduce((a, b) => a + b.min, 0)).toBe(150)
    expect(d.every((b) => b.min % 5 === 0)).toBe(true)
  })

  it('horas de hoje, semana, mês e sequência', () => {
    const t = totals([
      S('2027-01-04T10:00:00', 60), S('2027-01-04T15:00:00', 30), // seg
      S('2027-01-05T10:00:00', 120), // ter
      S('2027-01-06T10:00:00', 45), // qua (hoje)
      S('2027-01-03T10:00:00', 50), // dom da semana anterior
      S('2026-12-30T10:00:00', 10), // mês anterior
    ], '2027-01-06')
    expect(t).toMatchObject({ today: 45, week: 255, month: 305, streak: 4 })
    expect(totals([S('2027-01-05T10:00:00', 30)], '2027-01-06').streak).toBe(1) // ontem conta
    expect(totals([S('2027-01-04T10:00:00', 30)], '2027-01-06').streak).toBe(0)
  })

  it('detecta dia perdido e calcula a diluição', () => {
    const sch = buildSchedule({ startDate: '2027-01-04', contentHoursPerWeek: 12 }, [{ id: 'a', order: 1, estimatedMin: 6000, status: 'nao_iniciado', itemCode: 'I-1' }])
    expect(itemsOn(sch, '2027-01-05')[0]!.itemCode).toBe('I-1')
    const base = { schedule: sch, today: '2027-01-06', studyDays: [0, 1, 2, 3, 4, 5, 6], planStart: '2027-01-04' }
    expect(Math.round(missedYesterday({ ...base, sessions: [] }))).toBe(103)
    expect(missedYesterday({ ...base, sessions: [S('2027-01-05T10:00:00', 30)] })).toBe(0)
    expect(missedYesterday({ ...base, today: '2027-01-04', sessions: [] })).toBe(0) // antes do início
    expect(extraHoursToSplit(103, sch, '2027-01-06')).toBe(0.5)
    expect(fmtMin(103)).toBe('1 h 43')
  })
})
