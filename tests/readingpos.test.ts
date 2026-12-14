import { describe, expect, it, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { db } from '../src/data/db'
import { getReadingPos, saveReadingPos, readCounts } from '../src/data/summaries'

describe('posição de leitura sincronizada (TD-33)', () => {
  beforeEach(async () => { await db.userNotes.clear() })
  it('grava em userNotes com updatedAt, sem contar como seção lida', async () => {
    await saveReadingPos('sum-x', 's05', 0.4567)
    const p = await getReadingPos('sum-x')
    expect(p?.s).toBe('s05')
    expect(p?.r).toBeCloseTo(0.457, 3)
    const row = await db.userNotes.get('pos-sum-x')
    expect(row?.kind).toBe('posicao')
    expect(row?.updatedAt).toBeTruthy()
    expect((await readCounts()).get('sum-x')).toBeUndefined()
  })
  it('não regrava se a posição praticamente não mudou', async () => {
    await saveReadingPos('sum-x', 's05', 0.5)
    const a = (await db.userNotes.get('pos-sum-x'))!.updatedAt
    await new Promise((r) => setTimeout(r, 5))
    await saveReadingPos('sum-x', 's05', 0.505)
    expect((await db.userNotes.get('pos-sum-x'))!.updatedAt).toBe(a)
    await saveReadingPos('sum-x', 's06', 0.1)
    expect((await getReadingPos('sum-x'))?.s).toBe('s06')
  })
})
