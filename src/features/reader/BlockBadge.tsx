import { BSTATUS_LABEL, type BlockPerf, type BlockStatus } from '../../domain/readingBlocks'

const BS_STYLE: Record<BlockStatus, string> = { ok: 'bg-ok/15 text-ok', regular: 'bg-amber/15 text-amber', fraco: 'bg-bad/15 text-bad', refazer: 'bg-navy/10 text-navy', nao_testado: 'bg-line text-muted' }

/** Estado do bloco de teste e acerto da última tentativa (RF-21). */
export function BlockBadge({ perf }: { perf: BlockPerf }) {
  return <span className={`inline-block shrink-0 rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold ${BS_STYLE[perf.status]}`}>{BSTATUS_LABEL[perf.status]}{perf.last ? ` · ${Math.round(perf.last.acc * 100)}%` : ''}</span>
}
