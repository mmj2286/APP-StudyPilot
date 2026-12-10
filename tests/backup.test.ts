import { useTestDb } from '../src/data/db'
import { collectData, exportBackup, listSnapshots, restoreBackup, restoreSnapshot, validateBackup } from '../src/data/backup'
import { getMeta, getSettings, saveSettings } from '../src/data/settings'
import { needsBackupReminder } from '../src/domain/backupReminder'

const now = '2027-01-05T10:00:00.000Z'
const card = (id: string) => ({
  id, createdAt: now, updatedAt: now, type: 'qa', front: 'MM mínima (PIANC)?', back: '5% do calado ou 0,6 m',
  itemCode: 'VII-3', source: { itemCode: 'VII-3', locator: 'PIANC 121, 2.1.2.8' }, origin: 'usuario', validation: 'validado', tags: [], suspended: false,
})
const review = (id: string, cardId: string) => ({ id, createdAt: now, updatedAt: now, cardId, reviewedAt: now, rating: 3, responseMs: 4200, stateBefore: 'new' })

let n = 0
beforeEach(() => { useTestDb(`t-${++n}-${Math.random()}`) })

async function seed() {
  const { db } = await import('../src/data/db')
  await db.cards.bulkPut([card('c1'), card('c2')])
  await db.reviewLogs.put(review('r1', 'c1'))
  await saveSettings({ hoursPerDay: 3.5 })
}

describe('backup e restauração (E1)', () => {
  it('exportar → apagar → restaurar devolve os mesmos registros', async () => {
    await seed()
    const before = await collectData()
    const { json, fileName } = await exportBackup()
    expect(fileName).toMatch(/^studypilot-backup-\d{8}-\d{4}\.json$/)

    const { db } = await import('../src/data/db')
    await db.cards.clear(); await db.reviewLogs.clear(); await db.settings.clear()
    expect(await db.cards.count()).toBe(0)

    const v = validateBackup(json)
    expect(v.ok).toBe(true)
    if (!v.ok) return
    expect(v.counts.cards).toBe(2)
    await restoreBackup(v.data)

    const after = await collectData()
    expect(after.tables.cards).toEqual(before.tables.cards)
    expect(after.tables.reviewLogs).toEqual(before.tables.reviewLogs)
    expect((await getSettings()).hoursPerDay).toBe(3.5)
    expect((await getMeta()).lastExportAt).toBeDefined()
  })

  it('recusa arquivo inválido sem alterar nada', async () => {
    await seed()
    const { db } = await import('../src/data/db')
    expect(validateBackup('não é json').ok).toBe(false)
    expect(validateBackup(JSON.stringify({ app: 'outro' })).ok).toBe(false)
    const bad = JSON.parse((await exportBackup()).json)
    bad.tables.cards[0].front = 123
    const r = validateBackup(JSON.stringify(bad))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/Cartões|cards/)
    expect(await db.cards.count()).toBe(2)
  })

  it('recusa backup de versão mais nova do app', async () => {
    const f = JSON.parse((await exportBackup()).json)
    f.schemaVersion = 99
    const r = validateBackup(JSON.stringify(f))
    expect(r.ok).toBe(false)
  })

  it('guarda cópia automática antes de restaurar e permite voltar', async () => {
    await seed()
    const { db } = await import('../src/data/db')
    const empty = validateBackup(JSON.stringify({ app: 'studypilot', kind: 'backup', schemaVersion: 1, exportedAt: now, tables: {} }))
    if (!empty.ok) throw new Error(empty.error)
    await restoreBackup(empty.data)
    expect(await db.cards.count()).toBe(0)
    const snaps = await listSnapshots()
    expect(snaps.length).toBe(1)
    await restoreSnapshot(snaps[0]!.id)
    expect(await db.cards.count()).toBe(2)
  })
})

describe('configurações', () => {
  it('padrões: 3 h/dia, retenção 90%, início 04/01/2027', async () => {
    const s = await getSettings()
    expect(s.hoursPerDay).toBe(3)
    expect(s.desiredRetention).toBe(0.9)
    expect(s.planStartDate).toBe('2027-01-04')
  })
  it('rejeita valores fora dos limites', async () => {
    await expect(saveSettings({ desiredRetention: 0.5 })).rejects.toThrow()
  })
})

describe('lembrete de backup', () => {
  const d = new Date('2027-01-20T12:00:00Z')
  it('sem dados de estudo não lembra', () => {
    expect(needsBackupReminder({ now: d, reminderDays: 7, studyRecordCount: 0 }).due).toBe(false)
  })
  it('com dados e nunca exportado, lembra', () => {
    expect(needsBackupReminder({ now: d, reminderDays: 7, studyRecordCount: 5 })).toEqual({ due: true, daysSince: null })
  })
  it('lembra a partir do 7º dia', () => {
    expect(needsBackupReminder({ now: d, lastExportAt: '2027-01-14T12:00:00Z', reminderDays: 7, studyRecordCount: 5 }).due).toBe(false)
    expect(needsBackupReminder({ now: d, lastExportAt: '2027-01-13T12:00:00Z', reminderDays: 7, studyRecordCount: 5 })).toEqual({ due: true, daysSince: 7 })
  })
})
