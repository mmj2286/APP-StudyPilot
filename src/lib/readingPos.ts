/**
 * Posição de leitura de cada resumo (0.14.0). Fica neste aparelho (localStorage), como a sessão guiada:
 * guarda a seção visível no topo e quanto dela já passou, para reabrir exatamente ali.
 */
export type ReadingPos = { s: string; r: number; at: string }

const key = (summaryId: string) => `studypilot:leitura:${summaryId}`
/** Altura ocupada no topo pelas barras fixas (sessão guiada, Ajustes no computador e progresso do resumo). */
export const TOP_OFFSET = 128
export function topOffset(): number {
  const bar = typeof document !== 'undefined' ? document.querySelector('.sticky-under-bar') : null
  return bar ? Math.round(bar.getBoundingClientRect().bottom) + 12 : TOP_OFFSET
}

export function loadPos(summaryId: string): ReadingPos | null {
  try {
    const raw = localStorage.getItem(key(summaryId))
    const p = raw ? (JSON.parse(raw) as ReadingPos) : null
    return p && typeof p.s === 'string' && typeof p.r === 'number' ? p : null
  } catch { return null }
}

export function savePos(summaryId: string, pos: ReadingPos | null) {
  try {
    if (pos) localStorage.setItem(key(summaryId), JSON.stringify(pos))
    else localStorage.removeItem(key(summaryId))
  } catch { /* armazenamento indisponível: segue sem lembrar */ }
}

/** Seção no topo da tela e fração (0–1) já rolada dela. */
export function currentPos(sections: HTMLElement[], top = topOffset()): { s: string; r: number } | null {
  let pick: HTMLElement | null = null
  for (const el of sections) {
    if (el.getBoundingClientRect().top <= top + 4) pick = el
    else break
  }
  if (!pick) return null
  const rect = pick.getBoundingClientRect()
  const r = rect.height > 0 ? Math.min(1, Math.max(0, (top - rect.top) / rect.height)) : 0
  return { s: pick.id.replace(/^sec-/, ''), r: Math.round(r * 1000) / 1000 }
}

/** Rola a janela até a posição guardada; devolve false se a seção não existe mais. */
export function scrollToPos(pos: { s: string; r: number }, top = topOffset()): boolean {
  const el = document.getElementById(`sec-${pos.s}`)
  if (!el) return false
  const rect = el.getBoundingClientRect()
  window.scrollTo({ top: Math.max(0, window.scrollY + rect.top + rect.height * pos.r - top) })
  return true
}
