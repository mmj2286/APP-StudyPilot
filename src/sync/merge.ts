export type SyncRow = { id: string; updatedAt: string; [k: string]: unknown }

/**
 * Junta registro a registro: vale a alteração mais recente (updatedAt).
 * Exclusões são lógicas (deletedAt), então nada some por engano.
 * Retorna só os registros remotos que devem ser gravados no aparelho.
 */
export function rowsToApply(local: Map<string, SyncRow>, remote: SyncRow[]): SyncRow[] {
  const out: SyncRow[] = []
  for (const r of remote) {
    const l = local.get(r.id)
    if (!l || r.updatedAt > l.updatedAt) out.push(r)
  }
  return out
}
