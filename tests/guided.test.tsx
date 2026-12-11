import { useTestDb } from '../src/data/db'
import { listSessions } from '../src/data/sessions'
import { __resetGuided, addExtra, blockElapsedSec, completeBlock, endGuided, getGuided, pauseGuided, resumeGuided, startGuided } from '../src/lib/guided'

describe('sessão guiada (E5)', () => {
  beforeEach(() => { useTestDb(`g-${Math.random()}`); __resetGuided(); vi.useFakeTimers({ toFake: ['Date'] }) })
  afterEach(() => vi.useRealTimers())

  it('cronômetro com pausa, concluir bloco grava a sessão e passa ao próximo', async () => {
    vi.setSystemTime(new Date(2027, 0, 4, 8, 0, 0))
    startGuided(180, { itemCode: 'IV-4' })
    let g = getGuided()!
    expect(g.blocks.map((b) => b.key)).toEqual(['revisao', 'conteudo', 'pratica', 'fechamento'])
    vi.setSystemTime(new Date(2027, 0, 4, 8, 10, 0))
    pauseGuided()
    vi.setSystemTime(new Date(2027, 0, 4, 8, 30, 0)) // 20 min pausado não contam
    resumeGuided()
    vi.setSystemTime(new Date(2027, 0, 4, 8, 42, 0))
    g = getGuided()!
    expect(blockElapsedSec(g, 0)).toBe(22 * 60)
    await completeBlock()
    const s = await listSessions()
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ block: 'revisao', durationMin: 22, itemCode: 'IV-4' })
    expect(getGuided()!.current).toBe(1)
  })

  it('hora extra e encerrar gravam o tempo do bloco em curso', async () => {
    vi.setSystemTime(new Date(2027, 0, 4, 8, 0, 0))
    startGuided(30)
    await completeBlock() // 0 min: não grava
    vi.setSystemTime(new Date(2027, 0, 4, 8, 25, 0))
    await completeBlock()
    addExtra(30)
    vi.setSystemTime(new Date(2027, 0, 4, 8, 40, 0))
    await endGuided()
    expect(getGuided()).toBeNull()
    expect((await listSessions()).map((x) => [x.block, x.durationMin, x.isExtra])).toEqual([['conteudo', 25, false], ['extra', 15, true]])
  })
})
