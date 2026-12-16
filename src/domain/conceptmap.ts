/**
 * Mapa de conhecimento (RF-19, TD-41): disciplina → item (capítulo) → conceito, com dependências e lacunas.
 * Função pura. Conceitos, dependências e textos vêm só do repositório privado.
 * A evidência de cada conceito são as respostas a cartões e questões dos seus itens que tratam dele (palavras-chave),
 * mais os cartões de relação do próprio mapa.
 */
import { z } from 'zod'
import { evalDim, type DimCriteria, type DimResult, type DimStatus } from './dimensions'
import type { MLog } from './mastery'

export const ConceptData = z.object({
  area: z.string(),
  items: z.array(z.string()).min(1),
  summary: z.string(),
  keywords: z.array(z.string()).min(1),
  prereqs: z.array(z.object({ key: z.string(), why: z.string() })).default([]),
})
export type TConcept = z.infer<typeof ConceptData>
export type ConceptEntry = { id: string; key: string; title: string; d: TConcept }

export const CONCEPT: DimCriteria = { window: 20, minAttempts: 5, okAcc: 0.8, weakAcc: 0.6, minDays: 2, staleDays: 45 }
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export type Material = { id: string; itemCode: string; text: string; relations?: string[] }
/** Material de um conceito: dos itens dele, texto com alguma palavra-chave; ou cartão de relação do conceito. */
export function conceptMaterial(c: ConceptEntry, all: Material[]): string[] {
  const kws = c.d.keywords.map(norm)
  const items = new Set(c.d.items)
  return all.filter((m) => m.relations?.includes(c.key) || (items.has(m.itemCode) && kws.some((k) => m.text.includes(k)))).map((m) => m.id)
}

export type ConceptState = { entry: ConceptEntry; status: DimStatus; result: DimResult; material: string[]; layer: number; dependents: string[] }

/** Camada = maior distância a partir de um conceito sem pré-requisitos (ciclos são ignorados). */
export function layers(list: ConceptEntry[]): Map<string, number> {
  const byKey = new Map(list.map((c) => [c.key, c]))
  const memo = new Map<string, number>()
  const visit = (k: string, stack: Set<string>): number => {
    if (memo.has(k)) return memo.get(k)!
    if (stack.has(k)) return 0
    stack.add(k)
    const c = byKey.get(k)
    const l = c && c.d.prereqs.length ? 1 + Math.max(...c.d.prereqs.filter((p) => byKey.has(p.key)).map((p) => visit(p.key, stack)), -1) : 0
    stack.delete(k)
    memo.set(k, l)
    return l
  }
  for (const c of list) visit(c.key, new Set())
  return memo
}

export function buildMap(list: ConceptEntry[], material: Material[], logs: MLog[], now: Date): Map<string, ConceptState> {
  const lay = layers(list)
  const out = new Map<string, ConceptState>()
  for (const c of list) {
    const mat = conceptMaterial(c, material)
    const result = evalDim('relacionar', new Set(mat), logs, now, CONCEPT)
    out.set(c.key, { entry: c, status: result.status, result, material: mat, layer: lay.get(c.key) ?? 0, dependents: list.filter((x) => x.d.prereqs.some((p) => p.key === c.key)).map((x) => x.key) })
  }
  return out
}

const weak = (s: DimStatus) => s === 'fraco' || s === 'nao_testado'
const solid = (s: DimStatus) => s === 'ok' || s === 'sem_material'

export type Gaps = {
  /** conceitos fracos ou não testados que são base de outros: estudar primeiro */
  base: string[]
  /** prontos para avançar: base ok, o próprio conceito ainda não */
  next: string[]
  /** conceito em andamento apoiado numa base fraca */
  shaky: { key: string; weakPrereqs: string[] }[]
}
export function findGaps(m: Map<string, ConceptState>): Gaps {
  const all = [...m.values()].sort((a, b) => a.layer - b.layer || a.entry.title.localeCompare(b.entry.title, 'pt'))
  const status = (k: string) => m.get(k)?.status ?? 'sem_material'
  const base = all.filter((s) => weak(s.status) && s.dependents.length > 0).map((s) => s.entry.key)
  const next = all.filter((s) => !solid(s.status) && !base.includes(s.entry.key) && s.entry.d.prereqs.every((p) => solid(status(p.key)))).map((s) => s.entry.key)
  const shaky = all.filter((s) => !weak(s.status) && s.status !== 'sem_material')
    .map((s) => ({ key: s.entry.key, weakPrereqs: s.entry.d.prereqs.map((p) => p.key).filter((k) => weak(status(k))) }))
    .filter((x) => x.weakPrereqs.length > 0)
  return { base, next, shaky }
}

/** Cartões de relação gerados das dependências: "como A ajuda a entender B?". */
export function relationCards(list: ConceptEntry[]) {
  const title = new Map(list.map((c) => [c.key, c.title]))
  return list.flatMap((c) => c.d.prereqs.filter((p) => title.has(p.key)).map((p) => ({
    key: `${p.key}>${c.key}`, concepts: [c.key, p.key], itemCode: c.d.items[0]!,
    front: `Relacione: como "${title.get(p.key)}" ajuda a entender "${c.title}"?`, back: p.why,
  })))
}
