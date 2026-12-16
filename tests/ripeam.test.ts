import { describe, expect, it } from 'vitest'
import { RipeamData, describeSeen, makeQuiz, matchShapes, matchStack, sameSound, searchText, seenLights, type RipeamEntry } from '../src/domain/ripeam'

// dados de teste genéricos (o catálogo real fica só no repositório privado)
const mk = (id: string, title: string, d: Record<string, unknown>): RipeamEntry => ({ id, title, itemCode: 'X', locator: 'x', d: RipeamData.parse({ rule: 'R', group: 'outros', explain: '', ...d }) })
const motor = mk('m', 'Motor', { group: 'propulsao', night: { mastro: 1, mastroRe: true, bordos: true, alcancado: true }, sounds: [{ when: 'v', pattern: '—' }] })
const nuc = mk('n', 'Sem governo', { group: 'restrita', night: { stack: ['R', 'R'] }, day: { shapes: ['esfera', 'esfera'] }, sounds: [{ when: 'v', pattern: '— • •' }] })
const ram = mk('r', 'Restrita', { group: 'restrita', night: { stack: ['R', 'W', 'R'] }, day: { shapes: ['esfera', 'losango', 'esfera'] }, sounds: [{ when: 'v', pattern: '— • •' }] })
const reb = mk('t', 'Rebocando', { group: 'reboque', night: { mastro: 2, bordos: true, alcancado: true, reboque: true }, keywords: ['rebocador'] })
const ALL = [motor, nuc, ram, reb]

describe('RIPEAM visual (RF-17)', () => {
  it('setores: de frente vê mastros e os dois bordos; por ré só alcançado (e reboque)', () => {
    const front = seenLights(motor.d.night, 'proa')
    expect(front.map((l) => l.c).sort()).toEqual(['G', 'R', 'W', 'W'])
    expect(seenLights(motor.d.night, 'popa').map((l) => l.kind)).toEqual(['alcançado'])
    expect(seenLights(reb.d.night, 'popa').map((l) => l.c).sort()).toEqual(['W', 'Y'])
    // por boreste só a verde; por bombordo só a encarnada
    expect(seenLights(motor.d.night, 'BE').filter((l) => l.kind.startsWith('bordo')).map((l) => l.c)).toEqual(['G'])
    expect(seenLights(motor.d.night, 'BB').filter((l) => l.kind.startsWith('bordo')).map((l) => l.c)).toEqual(['R'])
    // de frente, a luz de mastro de ré fica acima da de vante e alinhada na vertical
    const [av, re] = [front.find((l) => l.kind === 'mastro')!, front.find((l) => l.kind === 'mastro de ré')!]
    expect(re.y).toBeGreaterThan(av.y)
    expect(re.x).toBeCloseTo(av.x)
    // no través com proa à direita (boreste) a de vante fica à direita
    const be = seenLights(motor.d.night, 'BE')
    expect(be.find((l) => l.kind === 'mastro')!.x).toBeGreaterThan(be.find((l) => l.kind === 'mastro de ré')!.x)
    // luzes circulares aparecem de qualquer lado
    for (const a of ['proa', 'BE', 'popa', 'BB'] as const) expect(seenLights(nuc.d.night, a)).toHaveLength(2)
    expect(describeSeen(seenLights(nuc.d.night, 'proa'))).toBe('2 encarnadas')
  })
  it('busca visual, por marcas e por texto', () => {
    expect(matchStack(ALL, ['R', 'W', 'R']).map((e) => e.id)).toEqual(['r'])
    expect(matchStack(ALL, [], { bordos: true, mastro: true }).map((e) => e.id)).toEqual(['m', 't'])
    expect(matchShapes(ALL, ['esfera', 'esfera']).map((e) => e.id)).toEqual(['n'])
    expect(searchText(ALL, 'REBOCADOR').map((e) => e.id)).toEqual(['t'])
    expect(searchText(ALL, 'sem   governo').map((e) => e.id)).toEqual(['n'])
  })
  it('quiz: alvo entre as opções, sem outra opção idêntica ao que se vê', () => {
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 30; i++) {
      const q = makeQuiz(nuc, ALL, rand)
      expect(q.options.some((o) => o.id === 'n')).toBe(true)
      expect(new Set(q.options.map((o) => o.id)).size).toBe(q.options.length)
      if (q.mode === 'som') expect(q.options.some((o) => o.id === 'r')).toBe(false) // mesmo apito não pode ser distrator
    }
    expect(sameSound(nuc, ALL).map((e) => e.id)).toEqual(['r'])
  })
})
