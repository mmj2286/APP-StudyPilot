import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { getDiagram, type DiagramEntry } from '../../data/contents'
import { buildSvg, parseMediaId, type MarkMode } from '../../domain/diagram'
import { sanitizeSvg } from '../../lib/sanitize'

/** Desenho com partes numeradas (RF-18). */
export function DiagramSvg({ entry, mode, names, highlight }: { entry: DiagramEntry; mode: MarkMode; names?: boolean; highlight?: number }) {
  const html = useMemo(() => sanitizeSvg(buildSvg(entry.d, mode, { names, highlight })), [entry, mode, names, highlight])
  return <div role="img" aria-label={entry.title} className="overflow-hidden rounded-xl border border-line bg-white [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: html }} />
}

/** Para cartões de desenho: mediaId "<conteúdo>#<parte>"; frente pergunta, verso mostra o nome. */
export function DiagramCardFigure({ mediaId, answer }: { mediaId?: string; answer: boolean }) {
  const ref = parseMediaId(mediaId)
  const entry = useLiveQuery(() => (ref ? getDiagram(ref.contentId) : undefined), [mediaId])
  if (!ref) return null
  if (!entry) return <p className="text-sm text-muted">Desenho não encontrado neste aparelho (sincronize em Ajustes).</p>
  return <DiagramSvg entry={entry} mode={answer ? { kind: 'resposta', n: ref.n } : { kind: 'pergunta', n: ref.n }} />
}
