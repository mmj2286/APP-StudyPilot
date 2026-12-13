import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { disciplineOf } from '../domain/session'

/**
 * Nomes para a tela (pedido do usuário, 13/12/2026): nunca mostrar o código romano da matéria ("IV") nem o
 * código do item ("IV-9"); mostrar o nome da matéria e o título do item (autor/obra/norma).
 */
export type Names = {
  /** "Legislação e Regulamentação" */
  disc: (code: string) => string
  /** título do item da bibliografia: "Lei 9.537/1997 – LESTA (texto atualizado)" */
  item: (itemCode: string) => string
  /** "Legislação e Regulamentação · Lei 9.537/1997 – LESTA" */
  full: (itemCode: string) => string
  /** matéria do item, por nome */
  discOf: (itemCode: string) => string
}

export async function loadNames(): Promise<Names> {
  const [ds, bib] = await Promise.all([db.disciplines.toArray(), db.bibItems.toArray()])
  const dn = new Map(ds.filter((d) => !d.deletedAt).map((d) => [d.code as string, d.name as string]))
  const it = new Map(bib.filter((b) => !b.deletedAt).map((b) => [b.itemCode as string, b.title as string]))
  const disc = (c: string) => dn.get(c) ?? 'Matéria'
  const item = (c: string) => it.get(c) ?? 'Item da bibliografia'
  const discOf = (c: string) => disc(disciplineOf(c))
  return { disc, item, discOf, full: (c) => `${discOf(c)} · ${item(c)}` }
}

const FALLBACK: Names = { disc: () => '', item: () => '', full: () => '', discOf: () => '' }
export function useNames(): Names {
  return useLiveQuery(loadNames, []) ?? FALLBACK
}
