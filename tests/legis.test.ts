import { describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import {
  applyPending, buildDrills, byId, checkNumber, clozeFrom, drillFromLogId, extensoToNumber, fullLabel, groupsOf, numberSlots, pendingDiffs, tokenize,
  type TNorm, type TProvision,
} from '../src/domain/legis'
import { useTestDb } from '../src/data/db'
import { cardsNeedingReview, createClozeCard, logDrill, validatePending } from '../src/data/legis'
import { listCards, saveCard } from '../src/data/cards'
import { errorBook } from '../src/data/errors'
import { shardOf } from '../src/sync/shards'

const T = '2026-12-12T10:00:00.000Z'
const P = (id: string, type: TProvision['type'], label: string, text: string, order: number, parentId?: string, extra: Partial<TProvision> = {}): TProvision =>
  ({ id: `lei:${id}`, normId: 'lei', parentId: parentId ? `lei:${parentId}` : undefined, type, label, text, order, createdAt: T, updatedAt: T, ...extra })

const LAW: TProvision[] = [
  P('c1', 'capitulo', 'Capítulo I', '', 1, undefined, { heading: 'DO SERVIÇO' }),
  P('art13', 'artigo', 'Art. 13', 'O serviço de praticagem será executado exclusivamente por práticos habilitados.', 2, 'c1'),
  P('art13/p4', 'paragrafo', '§ 4º', 'Pode conceder isenção a navios de até 100 m (cem metros) de comprimento com 2/3 (dois terços) de brasileiros.', 3, 'art13'),
  P('art13/p4/I', 'inciso', 'I', 'não desobrigará o pagamento, conforme a Lei nº 9.537, de 1997, art. 12;', 4, 'art13/p4'),
  P('c2', 'capitulo', 'Capítulo II', '', 5, undefined, { heading: 'DAS PENAS' }),
  P('art24', 'artigo', 'Art. 24', 'Da decisão caberá recurso no prazo de cinco dias úteis, contado da notificação.', 6, 'c2'),
  P('art25', 'artigo', 'Art. 25', 'As infrações são passíveis de multa, suspensão do certificado por até doze meses e cancelamento.', 7, 'c2'),
  P('art26', 'artigo', 'Art. 26', 'Será considerado reincidente aquele que cometer nova infração em período inferior a dois anos.', 8, 'c2'),
  P('art27', 'artigo', 'Art. 27', 'A pena de cancelamento será aplicada pelo Tribunal Marítimo nos casos previstos nesta Lei, com publicidade.', 9, 'c2'),
  P('art28', 'artigo', 'Art. 28', '(Revogado)', 10, 'c2', { revoked: true }),
]
const map = byId(LAW)
const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]! }

describe('legislação — domínio', () => {
  it('rótulo completo e grupos por capítulo', () => {
    expect(fullLabel(map.get('lei:art13/p4/I')!, map)).toBe('Art. 13, § 4º, I')
    const g = groupsOf(LAW)
    expect(g.map((x) => x.title)).toEqual(['Capítulo I – DO SERVIÇO', 'Capítulo II – DAS PENAS'])
    expect(g[0]!.items.map((p) => p.label)).toEqual(['Art. 13', '§ 4º', 'I'])
  })

  it('números: prazos e limites sim; referências a lei, artigo e ano não', () => {
    const s = numberSlots(map.get('lei:art13/p4')!.text)
    expect(s.map((x) => x.answer)).toEqual(['100', '2/3'])
    expect(map.get('lei:art13/p4')!.text.slice(s[0]!.start, s[0]!.end)).toBe('100 m (cem metros)') // o extenso some junto
    expect(numberSlots(map.get('lei:art13/p4/I')!.text)).toEqual([])
    expect(numberSlots('no prazo de cinco dias úteis')[0]).toMatchObject({ answer: 'cinco', value: 5 })
    expect(extensoToNumber('trinta e cinco')).toBe(35)
    expect(extensoToNumber('cento e vinte')).toBe(120)
  })

  it('confere resposta em algarismo ou por extenso', () => {
    const [cinco] = numberSlots('recurso no prazo de cinco dias úteis')
    expect(checkNumber('5', cinco!)).toBe(true)
    expect(checkNumber('cinco dias', cinco!)).toBe(true)
    expect(checkNumber('10', cinco!)).toBe(false)
    const [, frac] = numberSlots(map.get('lei:art13/p4')!.text)
    expect(checkNumber('2/3', frac!)).toBe(true)
    expect(checkNumber('3/4', frac!)).toBe(false)
  })

  it('lacuna: palavras vizinhas viram uma lacuna e o texto continua o oficial', () => {
    const text = map.get('lei:art24')!.text
    const toks = tokenize(text)
    const idx = (w: string) => toks.findIndex((t) => t.t === w)
    const c = clozeFrom(text, new Set([idx('cinco'), idx('dias'), idx('úteis')]))
    expect(c).toContain('{{cinco dias úteis}}')
    expect(c.replace(/\{\{|\}\}/g, '')).toBe(text)
  })

  it('treino: 10 perguntas sem repetir dispositivo, nada de revogado; id reconstrói a pergunta', () => {
    const ds = buildDrills(LAW, 'misto', 10, seq([0.1, 0.7, 0.3, 0.9, 0.5]))
    expect(ds.length).toBeGreaterThan(3)
    expect(new Set(ds.map((d) => d.provisionId)).size).toBe(ds.length)
    expect(ds.some((d) => d.provisionId === 'lei:art28')).toBe(false)
    const q = ds.find((d) => d.kind === 'dispositivo')!
    expect(q.kind === 'dispositivo' && q.options).toContain(q.kind === 'dispositivo' ? q.answer : '')
    const n = ds.find((d) => d.kind === 'numeros')!
    const again = drillFromLogId(n.id, LAW)!
    expect(again.kind === 'numeros' && n.kind === 'numeros' && again.slot.answer).toBe(n.kind === 'numeros' ? n.slot.answer : '')
  })

  it('versão pendente: compara e aplica', () => {
    const changed = { ...map.get('lei:art24')!, pendingChange: 'alterado' as const, pendingText: 'Da decisão caberá recurso no prazo de dez dias.' }
    const d = pendingDiffs([changed])
    expect(d[0]).toMatchObject({ change: 'alterado', where: 'Art. 24', after: 'Da decisão caberá recurso no prazo de dez dias.' })
    const applied = applyPending(changed, T)
    expect(applied.text).toBe('Da decisão caberá recurso no prazo de dez dias.')
    expect(applied.pendingChange).toBeUndefined()
    expect(applyPending({ ...changed, pendingChange: 'removido' }, T).deletedAt).toBe(T)
  })

  it('dispositivos sincronizam num arquivo por norma', () => {
    expect(shardOf('provisions', { id: 'x', normId: 'lei-9537-1997' })).toBe('lei-9537-1997')
    expect(shardOf('norms', { id: 'x' })).toBe('all')
  })
})

describe('legislação — banco', () => {
  const norm: TNorm = { id: 'lei', itemCode: 'IV-9', title: 'Lei de teste', kind: 'lei', versionLabel: 'v1', sourceFile: 'x.pdf', textHash: 'h1', status: 'vigente', createdAt: T, updatedAt: T }

  it('migração v3 → v4 preserva cartões e cria as tabelas de legislação', async () => {
    const name = `mig4-${Math.random()}`
    const old = new Dexie(name)
    old.version(3).stores({ cards: 'id, itemCode, validation, origin', settings: 'id' })
    await old.open()
    await old.table('cards').put({ id: 'c1', front: 'antigo' })
    old.close()
    const db = useTestDb(name)
    expect((await db.cards.get('c1'))?.front).toBe('antigo')
    expect(await db.norms.count()).toBe(0)
    expect(await db.provisions.count()).toBe(0)
  })

  it('lacuna só com o texto oficial; aviso quando o dispositivo muda após validar', async () => {
    const db = useTestDb(`leg-${Math.random()}`)
    await db.norms.put(norm as never)
    await db.provisions.bulkPut(LAW as never[])
    const p = map.get('lei:art24')!
    await expect(createClozeCard(norm, p, map, 'Texto inventado {{x}}')).rejects.toThrow(/texto oficial/)
    await expect(createClozeCard(norm, p, map, p.text)).rejects.toThrow(/ao menos uma palavra/)
    const card = await createClozeCard(norm, p, map, p.text.replace('cinco dias úteis', '{{cinco dias úteis}}'))
    expect(card).toMatchObject({ type: 'cloze', provisionId: 'lei:art24', itemCode: 'IV-9', validation: 'validado' })
    expect((await cardsNeedingReview(await listCards())).size).toBe(0)

    // nova versão pendente: o texto vigente não muda até validar
    await db.provisions.put({ ...p, pendingChange: 'alterado', pendingText: 'Da decisão caberá recurso no prazo de dez dias.' } as never)
    await db.norms.put({ ...norm, status: 'pendente', pendingVersionLabel: 'v2' } as never)
    expect(((await db.provisions.get('lei:art24')) as unknown as TProvision).text).toBe(p.text)
    expect((await cardsNeedingReview(await listCards())).has(card.id)).toBe(true)
    await new Promise((r) => setTimeout(r, 5))
    await validatePending('lei')
    const after = (await db.provisions.get('lei:art24')) as unknown as TProvision
    expect(after.text).toBe('Da decisão caberá recurso no prazo de dez dias.')
    expect(after.pendingChange).toBeUndefined()
    expect(await db.norms.get('lei')).toMatchObject({ status: 'vigente', versionLabel: 'v2' })
    expect((await cardsNeedingReview(await listCards())).has(card.id)).toBe(true)
    // editar o cartão depois da mudança tira o aviso
    await new Promise((r) => setTimeout(r, 5))
    await saveCard({ ...card, front: after.text.replace('dez dias', '{{dez dias}}') })
    expect((await cardsNeedingReview(await listCards())).size).toBe(0)
  })

  it('erro no treino entra no caderno de erros', async () => {
    useTestDb(`legerr-${Math.random()}`)
    const [d] = buildDrills(LAW, 'numeros', 1, () => 0)
    await logDrill(d!, false, '7', 1200)
    const book = await errorBook()
    expect(book).toHaveLength(1)
    expect(book[0]).toMatchObject({ cardId: d!.id, given: '7', status: 'aberto' })
  })
})
