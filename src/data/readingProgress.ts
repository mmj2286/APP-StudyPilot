import { db } from './db'
import { BLOCK_TARGET, blockPerf, groupSections, sumBlocks, type BLog, type BlockPerf, type BlockSum, type RBlock } from '../domain/readingBlocks'
import { loadBlockSize } from '../lib/blockSize'

/** Desempenho da leitura e dos testes por bloco (RF-21): resumo → item → matéria. */
export type SumBlock = RBlock & { perf: BlockPerf; firstSection: string; firstTitle: string }
export type SumProgress = { id: string; title: string; itemCodes: string[]; sections: number; read: number; blocks: SumBlock[]; sum: BlockSum }
export type ItemProgress = { itemCode: string; summaries: SumProgress[]; sections: number; read: number; sum: BlockSum }
export type DiscProgress = { disc: string; items: ItemProgress[]; sections: number; read: number; sum: BlockSum }

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
type Sec = { id: string; title: string; minutes: number }
type Sum = { id: string; title: string; itemCode: string; itemCodes: string[]; sections: Sec[]; deletedAt?: string }
type Card = { id: string; summarySectionId?: string; validation: string; suspended?: boolean; deletedAt?: string }

export async function readingProgress(now = new Date()): Promise<{ discs: DiscProgress[]; byItem: Map<string, ItemProgress> }> {
  const [sums, cards, notes] = await Promise.all([db.summaries.toArray(), db.cards.toArray(), db.userNotes.toArray()]) as unknown as [Sum[], Card[], { kind: string; summaryId?: string; sectionId?: string; deletedAt?: string }[]]
  const target = BLOCK_TARGET[loadBlockSize()]
  const bySec = new Map<string, string[]>()
  for (const c of cards) {
    if (c.deletedAt || c.suspended || c.validation !== 'validado' || !c.summarySectionId) continue
    bySec.set(c.summarySectionId, [...(bySec.get(c.summarySectionId) ?? []), c.id])
  }
  const ids = [...bySec.values()].flat()
  const logs = ids.length ? (await db.reviewLogs.where('cardId').anyOf(ids).toArray()) as unknown as (BLog & { deletedAt?: string })[] : []
  const logsByCard = new Map<string, BLog[]>()
  for (const l of logs) if (!l.deletedAt) logsByCard.set(l.cardId, [...(logsByCard.get(l.cardId) ?? []), l])
  const read = new Set(notes.filter((n) => n.kind === 'lida' && !n.deletedAt).map((n) => `${n.summaryId}#${n.sectionId}`))

  const summaries: SumProgress[] = sums.filter((s) => !s.deletedAt).map((s) => {
    const cardsOf = (sid: string) => bySec.get(`${s.id}#${sid}`) ?? []
    const blocks = groupSections(s.sections.map((x) => ({ id: x.id, title: x.title, minutes: x.minutes, cards: cardsOf(x.id).length })), target).map((b) => {
      const cids = b.sectionIds.flatMap(cardsOf)
      const first = s.sections.find((x) => x.id === b.sectionIds[0])!
      return { ...b, perf: blockPerf(cids, cids.flatMap((c) => logsByCard.get(c) ?? []), now), firstSection: first.id, firstTitle: first.title }
    }).filter((b) => b.cards > 0)
    return { id: s.id, title: s.title, itemCodes: s.itemCodes?.length ? s.itemCodes : [s.itemCode], sections: s.sections.length, read: s.sections.filter((x) => read.has(`${s.id}#${x.id}`)).length, blocks, sum: sumBlocks(blocks) }
  })
  const byItem = new Map<string, ItemProgress>()
  for (const s of summaries) {
    const code = s.itemCodes[0] ?? '?'
    const it = byItem.get(code) ?? { itemCode: code, summaries: [], sections: 0, read: 0, sum: sumBlocks([]) }
    it.summaries.push(s)
    byItem.set(code, it)
  }
  for (const it of byItem.values()) {
    it.sections = it.summaries.reduce((a, s) => a + s.sections, 0)
    it.read = it.summaries.reduce((a, s) => a + s.read, 0)
    it.sum = sumBlocks(it.summaries.flatMap((s) => s.blocks))
  }
  const discMap = new Map<string, ItemProgress[]>()
  for (const it of byItem.values()) { const d = it.itemCode.split('-')[0]!; discMap.set(d, [...(discMap.get(d) ?? []), it]) }
  const num = (c: string) => Number(c.split('-')[1]) || 0
  const discs: DiscProgress[] = [...discMap.entries()].map(([disc, items]) => ({
    disc, items: items.sort((a, b) => num(a.itemCode) - num(b.itemCode)),
    sections: items.reduce((a, i) => a + i.sections, 0), read: items.reduce((a, i) => a + i.read, 0),
    sum: sumBlocks(items.flatMap((i) => i.summaries.flatMap((s) => s.blocks))),
  })).sort((a, b) => ROMAN.indexOf(a.disc) - ROMAN.indexOf(b.disc))
  return { discs, byItem }
}
