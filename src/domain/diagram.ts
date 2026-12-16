/**
 * Desenhos com partes numeradas (RF-18, TD-40): esquema e montagem do SVG com os marcadores.
 * Os desenhos e textos ficam só no repositório privado; aqui está só o motor.
 */
import { z } from 'zod'

export const DiagramPart = z.object({
  n: z.number().int().min(1), name: z.string(), x: z.number(), y: z.number(), lx: z.number(), ly: z.number(),
  explain: z.string(), memo: z.string().optional(),
})
export const DiagramData = z.object({ viewBox: z.string().regex(/^[\d.\s-]+$/), svg: z.string(), intro: z.string(), parts: z.array(DiagramPart).min(1) })
export type TDiagram = z.infer<typeof DiagramData>
export type TPart = z.infer<typeof DiagramPart>

/** Como mostrar os marcadores: todos numerados, só um perguntado ("?"), ou um revelado. */
export type MarkMode = { kind: 'todos' } | { kind: 'pergunta'; n: number } | { kind: 'resposta'; n: number }

/** Cartão de desenho: mediaId = "<id do conteúdo>#<número da parte>". */
export function parseMediaId(mediaId?: string): { contentId: string; n: number } | null {
  const m = /^(.+)#(\d+)$/.exec(mediaId ?? '')
  return m ? { contentId: m[1]!, n: Number(m[2]) } : null
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** SVG completo (desenho + marcadores). O resultado ainda passa pelo sanitizeSvg na tela. */
export function buildSvg(d: TDiagram, mode: MarkMode, opts: { highlight?: number; names?: boolean } = {}): string {
  const [vx, vy, vw, vh] = d.viewBox.trim().split(/\s+/).map(Number) as [number, number, number, number]
  // nome embaixo do número; perto do rodapé, em cima
  const ny = (y: number) => (y > vy + vh * 0.82 ? y - 14 : y + 22)
  // nome perto da borda: alinhar para dentro para não ser cortado
  const anchor = (x: number) => (x > vx + vw * 0.8 ? 'end' : x < vx + vw * 0.2 ? 'start' : 'middle')
  const tx = (x: number) => (anchor(x) === 'end' ? x + 11 : anchor(x) === 'start' ? x - 11 : x)
  const marks = d.parts.map((p) => {
    const asked = mode.kind !== 'todos' && p.n === mode.n
    if (mode.kind !== 'todos' && !asked) return ''
    const hl = asked || opts.highlight === p.n
    const label = mode.kind === 'pergunta' ? '?' : String(p.n)
    const fill = hl ? '#c9821f' : '#14324a'
    const leader = p.lx !== p.x || p.ly !== p.y ? `<line x1="${p.lx}" y1="${p.ly}" x2="${p.x}" y2="${p.y}" stroke="${fill}" stroke-width="1.4"/>` : ''
    const name = opts.names || mode.kind === 'resposta'
      ? `<text x="${tx(p.lx)}" y="${ny(p.ly)}" text-anchor="${anchor(p.lx)}" font-size="11" font-weight="700" fill="#14324a" stroke="#fff" stroke-width="3" paint-order="stroke" font-family="sans-serif">${esc(p.name)}</text>` : ''
    return `${leader}<circle cx="${p.x}" cy="${p.y}" r="2.6" fill="${fill}"/><circle cx="${p.lx}" cy="${p.ly}" r="${hl ? 11 : 9}" fill="${fill}" stroke="#fff" stroke-width="2"/><text x="${p.lx}" y="${p.ly + 4}" text-anchor="middle" font-size="${hl ? 12 : 10}" font-weight="700" fill="#fff" font-family="sans-serif">${label}</text>${name}`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${d.viewBox}">${d.svg}${marks}</svg>`
}

/** Cartões gerados de um desenho: um por parte (FSRS cuida da repetição). */
export function diagramCards(contentId: string, title: string, d: TDiagram) {
  return d.parts.map((p) => ({
    key: `${contentId}#${p.n}`, front: `Que parte é esta? — ${title}`, back: p.name, explanation: p.explain, mnemonic: p.memo, mediaId: `${contentId}#${p.n}`,
  }))
}
