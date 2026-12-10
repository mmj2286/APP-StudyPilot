import { daysBetween, planStatus } from '../src/lib/dates'

describe('planStatus', () => {
  it('conta os dias até o início do plano', () => {
    expect(planStatus('2026-12-10')).toEqual({ kind: 'before', daysToStart: 25 })
  })
  it('primeiro dia do plano é semana 1, dia 1', () => {
    expect(planStatus('2027-01-04')).toEqual({ kind: 'running', week: 1, day: 1 })
  })
  it('oitavo dia é semana 2, dia 1', () => {
    expect(planStatus('2027-01-11')).toEqual({ kind: 'running', week: 2, day: 1 })
  })
  it('daysBetween atravessa o ano', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
  })
})
