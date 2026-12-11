import Dexie from 'dexie'
import { StudyPilotDB, useTestDb, type SyncConfig } from '../src/data/db'
import { getDevice, saveDevice } from '../src/data/device'
import { collectData, restoreBackup, validateBackup } from '../src/data/backup'
import { getSettings, saveSettings } from '../src/data/settings'
import { canonicalStringify, gitBlobSha } from '../src/sync/canonical'
import { syncOnce } from '../src/sync/engine'
import { rowsToApply } from '../src/sync/merge'
import { shardOf } from '../src/sync/shards'
import { FakeGitHub } from './fakeGitHub'

const cfg: SyncConfig = { owner: 'u', repo: 'studypilot-dados', branch: 'main', token: 'segredo-123', enabled: true }
let n = 0
const names = () => [`A-${++n}-${Math.random()}`, `B-${n}-${Math.random()}`] as const
const t = (s: number) => new Date(Date.UTC(2027, 0, 5, 10, 0, s)).toISOString()
const card = (id: string, front: string, updatedAt = t(0)) => ({
  id, createdAt: t(0), updatedAt, type: 'qa', front, back: 'x', itemCode: 'VII-3',
  source: { itemCode: 'VII-3', locator: 'p. 1' }, origin: 'usuario', validation: 'validado', tags: [], suspended: false,
})

async function as(name: string) {
  const db = useTestDb(name)
  await saveDevice({ sync: cfg })
  return db
}

describe('sincronização entre aparelhos (E1.5)', () => {
  it('sha do blob igual ao do git (git hash-object)', async () => {
    // echo -n "oi" | git hash-object --stdin
    expect(await gitBlobSha('hello\n')).toBe('ce013625030ba8dba906f756967f9e9ca394464a')
    expect(await gitBlobSha('')).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391')
    expect(canonicalStringify({ b: 1, a: { d: 2, c: undefined } })).toBe('{"a":{"d":2},"b":1}')
  })

  it('o que muda no celular aparece no computador (e vice-versa)', async () => {
    const gh = new FakeGitHub()
    const [A, B] = names()
    await as(A)
    await saveSettings({ hoursPerDay: 3.5 })
    await syncOnce(gh)

    await as(B)
    expect((await getSettings()).hoursPerDay).toBe(3)
    const r = await syncOnce(gh)
    expect(r.pulled).toBeGreaterThan(0)
    expect((await getSettings()).hoursPerDay).toBe(3.5)

    const dbB = useTestDb(B)
    await dbB.cards.put(card('c1', 'Pergunta do computador'))
    await syncOnce(gh)

    const dbA = useTestDb(A)
    await syncOnce(gh)
    expect((await dbA.cards.get('c1'))?.front).toBe('Pergunta do computador')
    expect(gh.files()).toContain('sync/v1/cards/VII-3.json')
  })

  it('conflito no mesmo registro: vale a alteração mais recente', async () => {
    const local = new Map([['c1', { id: 'c1', updatedAt: t(5), v: 'local' }]])
    expect(rowsToApply(local, [{ id: 'c1', updatedAt: t(3), v: 'velho' }])).toEqual([])
    expect(rowsToApply(local, [{ id: 'c1', updatedAt: t(9), v: 'novo' }])).toHaveLength(1)
  })

  it('dois aparelhos editando ao mesmo tempo convergem (repete após conflito)', async () => {
    const gh = new FakeGitHub()
    const [A, B] = names()
    const dbA = await as(A)
    await dbA.cards.put(card('c1', 'A', t(1)))
    await syncOnce(gh)
    const dbB = await as(B)
    await syncOnce(gh)
    await dbB.cards.put(card('c2', 'B novo', t(2)))

    useTestDb(A)
    await dbA.cards.put(card('c1', 'A editado', t(3)))
    // B grava enquanto A está no meio do envio
    gh.beforeNextRef = async () => {
      useTestDb(B)
      await syncOnce(gh)
      useTestDb(A)
    }
    await syncOnce(gh)
    useTestDb(B)
    await syncOnce(gh)

    const a = (await new StudyPilotDB(A).cards.toArray()).map((c) => c.front).sort()
    const b = (await new StudyPilotDB(B).cards.toArray()).map((c) => c.front).sort()
    expect(a).toEqual(['A editado', 'B novo'])
    expect(b).toEqual(a)
  })

  it('históricos ficam em arquivos por mês e resumos por item', () => {
    expect(shardOf('reviewLogs', { id: 'r', createdAt: '2027-03-10T00:00:00Z' })).toBe('2027-03')
    expect(shardOf('summaries', { id: 's', itemCode: 'VII-3' })).toBe('VII-3')
    expect(shardOf('cards', { id: 'c', itemCode: 'I-2' } as never)).toBe('I-2')
    expect(shardOf('planItems', { id: 'p' })).toBe('all')
  })

  it('a chave de acesso fica só no aparelho: não vai para backup nem para o GitHub', async () => {
    const gh = new FakeGitHub()
    const [A] = names()
    await as(A)
    await saveSettings({ hoursPerDay: 4 })
    await syncOnce(gh)
    const backup = JSON.stringify(await collectData())
    expect(backup).not.toContain('segredo-123')
    for (const sha of gh.blobs.keys()) expect(gh.blobs.get(sha)).not.toContain('segredo-123')
  })

  it('restaurar backup com sincronização ativa substitui os dados do GitHub', async () => {
    const gh = new FakeGitHub()
    const [A, B] = names()
    const dbA = await as(A)
    await dbA.cards.bulkPut([card('c1', 'um'), card('c2', 'dois')])
    const snapshot = await collectData()
    await dbA.cards.put(card('c3', 'tres'))
    await syncOnce(gh)

    const v = validateBackup(JSON.stringify(snapshot))
    if (!v.ok) throw new Error(v.error)
    await restoreBackup(v.data)
    expect((await getDevice()).forcePush).toBe(true)
    await syncOnce(gh)
    expect((await getDevice()).forcePush).toBe(false)

    const dbB = await as(B)
    await syncOnce(gh)
    expect((await dbB.cards.toArray()).map((c) => c.id).sort()).toEqual(['c1', 'c2'])
  })

  it('aparelho que já tinha os dados antigos adota a restauração (não ressuscita registros)', async () => {
    const gh = new FakeGitHub()
    const [A, B] = names()
    const dbA = await as(A)
    await dbA.cards.put(card('c1', 'um'))
    const snapshot = await collectData()
    await dbA.cards.put(card('c3', 'tres'))
    await syncOnce(gh)
    const dbB = await as(B)
    await syncOnce(gh) // B agora tem c1 e c3
    useTestDb(A)
    await syncOnce(gh) // A conhece a marca atual
    const v = validateBackup(JSON.stringify(snapshot))
    if (!v.ok) throw new Error(v.error)
    await restoreBackup(v.data)
    await syncOnce(gh)

    useTestDb(B)
    await syncOnce(gh)
    expect((await dbB.cards.toArray()).map((c) => c.id)).toEqual(['c1'])
    expect(gh.files()).not.toContain('sync/v1/cards/c3.json')
    useTestDb(A)
    await syncOnce(gh)
    expect((await new StudyPilotDB(A).cards.toArray()).map((c) => c.id)).toEqual(['c1'])
  })

  it('migração v1 → v2 preserva os dados e cria a tabela local', async () => {
    const name = `mig-${Math.random()}`
    const old = new Dexie(name)
    old.version(1).stores({ cards: 'id, itemCode, validation, origin', settings: 'id' })
    await old.open()
    await old.table('cards').put(card('c1', 'antigo'))
    old.close()
    const db = useTestDb(name)
    expect((await db.cards.get('c1'))?.front).toBe('antigo')
    expect((await getDevice()).deviceId).toBeTruthy()
    expect(await db.device.count()).toBe(0) // ler não grava
  })
})

describe('validação do que chega pela sincronização (TD-18)', () => {
  it('registro inválido aborta a rodada sem alterar nada', async () => {
    const gh = new FakeGitHub()
    const db = useTestDb(`val-${Math.random()}`)
    await saveDevice({ sync: cfg })
    await db.cards.put(card('c1', 'meu'))
    await gh.commit(await gh.getHead(), [{ path: 'sync/v1/cards/all.json', content: JSON.stringify([{ id: 'x', updatedAt: t(9) }]) }])
    await expect(syncOnce(gh)).rejects.toThrow(/inválido.*Nada foi alterado/)
    expect((await db.cards.toArray()).map((c) => c.id)).toEqual(['c1'])
  })
})
