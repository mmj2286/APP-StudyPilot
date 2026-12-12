import { db } from './db'
import { Norm, Provision, ReviewLog } from '../schemas/entities'
import { applyPending, byId, fullLabel, type Drill, type TNorm, type TProvision } from '../domain/legis'
import { saveCard, type TCard } from './cards'

/** Legislação (RF-07, TD-28): leitura das normas, lacuna a partir do texto oficial, treinos e validação de versão. */

export async function listNorms(): Promise<TNorm[]> {
  return ((await db.norms.toArray()) as unknown as TNorm[]).filter((n) => !n.deletedAt)
}
export async function getNorm(id: string) {
  const n = (await db.norms.get(id)) as unknown as TNorm | undefined
  return n && !n.deletedAt ? n : undefined
}
export async function provisionsOf(normId: string): Promise<TProvision[]> {
  const rows = (await db.provisions.where('normId').equals(normId).toArray()) as unknown as TProvision[]
  return rows.filter((p) => !p.deletedAt).sort((a, b) => a.order - b.order)
}
export async function allProvisions(): Promise<TProvision[]> {
  return ((await db.provisions.toArray()) as unknown as TProvision[]).filter((p) => !p.deletedAt)
}
/** Quantos dispositivos por norma (para a lista). */
export async function provisionCounts(): Promise<Map<string, number>> {
  const m = new Map<string, number>()
  await db.provisions.each((p) => {
    const r = p as unknown as TProvision
    if (!r.deletedAt && r.type !== 'capitulo' && r.type !== 'titulo' && r.type !== 'secao') m.set(r.normId, (m.get(r.normId) ?? 0) + 1)
  })
  return m
}

/** Cartão de lacuna: só a partir do texto oficial do dispositivo (o texto com {{…}} vem de clozeFrom sobre p.text). */
export async function createClozeCard(norm: TNorm, p: TProvision, map: Map<string, TProvision>, clozeText: string): Promise<TCard> {
  const plain = clozeText.replace(/\{\{|\}\}/g, '')
  if (plain !== p.text || !/\{\{.+?\}\}/.test(clozeText)) throw new Error('A lacuna precisa usar o texto oficial do dispositivo e esconder ao menos uma palavra.')
  const where = fullLabel(p, map)
  return saveCard({
    type: 'cloze', front: clozeText, back: `${where} — ${norm.title}`, itemCode: norm.itemCode,
    source: { itemCode: norm.itemCode, locator: `${norm.title}, ${where}`, file: norm.sourceFile },
    origin: 'usuario', validation: 'validado', tags: ['legislacao'], provisionId: p.id,
  })
}

/** Cartões de lacuna ligados a dispositivos cujo texto mudou depois que o cartão foi feito. */
export async function cardsNeedingReview(cards: TCard[]): Promise<Set<string>> {
  const linked = cards.filter((c) => c.provisionId && !c.deletedAt)
  if (!linked.length) return new Set()
  const ps = (await db.provisions.bulkGet(linked.map((c) => c.provisionId!))) as unknown as (TProvision | undefined)[]
  const out = new Set<string>()
  linked.forEach((c, i) => {
    const p = ps[i]
    if (!p || p.deletedAt || (p.changedAt && p.changedAt > c.updatedAt) || p.pendingChange) out.add(c.id)
  })
  return out
}

/** Registra a resposta de um treino no histórico (entra no caderno de erros se errou). */
export async function logDrill(d: Drill, correct: boolean, given: string, responseMs: number) {
  const now = new Date().toISOString()
  await db.reviewLogs.put(ReviewLog.parse({
    id: `lg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, cardId: d.id, reviewedAt: now, rating: correct ? 3 : 1,
    responseMs: Math.max(0, Math.round(responseMs)), typedAnswer: given || undefined, stateBefore: 'drill', createdAt: now, updatedAt: now,
  }))
}

/** "Validar nova versão": aplica o texto pendente de todos os dispositivos e marca a norma como vigente. */
export async function validatePending(normId: string) {
  const now = new Date().toISOString()
  await db.transaction('rw', db.norms, db.provisions, async () => {
    const n = (await db.norms.get(normId)) as unknown as TNorm | undefined
    if (!n) return
    const ps = (await db.provisions.where('normId').equals(normId).toArray()) as unknown as TProvision[]
    for (const p of ps) if (p.pendingChange && !p.deletedAt) await db.provisions.put(Provision.parse(applyPending(p, now)) as never)
    const { pendingVersionLabel, pendingTextHash, ...rest } = n as TNorm & { pendingTextHash?: string }
    await db.norms.put(Norm.parse({ ...rest, versionLabel: pendingVersionLabel ?? n.versionLabel, textHash: pendingTextHash ?? n.textHash, status: 'vigente', validatedAt: now, updatedAt: now }) as never)
  })
}

export { byId }
