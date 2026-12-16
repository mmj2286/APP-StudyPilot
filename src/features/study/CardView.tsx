import { Brain, PencilRuler, Scale } from 'lucide-react'
import { useMemo } from 'react'
import { parseCloze } from '../../domain/session'
import type { TCard } from '../../data/cards'
import { sanitizeSvg } from '../../lib/sanitize'
import { DiagramCardFigure } from '../tools/DiagramFigure'

const label = 'mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted'

/** Mostra a frente ou o verso de um cartão conforme o tipo. */
export function CardFront({ card, answered }: { card: TCard; answered?: boolean }) {
  if (card.type === 'image_occlusion')
    return <div><p className="mb-2 text-[1.05rem] font-medium">{card.front}</p><DiagramCardFigure mediaId={card.mediaId} answer={!!answered} /></div>
  if (card.type === 'cloze') return <p className="whitespace-pre-wrap text-[1.12rem] leading-relaxed">{parseCloze(card.front).front}</p>
  if (card.type === 'tf') return <p className="whitespace-pre-wrap text-[1.12rem] leading-relaxed"><span className={label}>Verdadeiro ou falso?</span>{card.front}</p>
  if (card.type === 'caso')
    return <p className="whitespace-pre-wrap text-[1.08rem] leading-relaxed"><span className={label}><Scale size={14} aria-hidden /> Caso prático — o que se aplica?</span>{card.front}</p>
  if (card.type === 'desenho')
    return <p className="whitespace-pre-wrap text-[1.12rem] font-medium leading-relaxed"><span className={label}><PencilRuler size={14} aria-hidden /> Esboce no papel antes de virar</span>{card.front}</p>
  return <p className="whitespace-pre-wrap text-[1.12rem] font-medium leading-relaxed">{card.front}</p>
}

export function CardBack({ card }: { card: TCard }) {
  if (card.type === 'cloze') {
    const parts = card.front.split(/(\{\{.+?\}\})/g)
    return (
      <p className="whitespace-pre-wrap text-[1.05rem] leading-relaxed">
        {parts.map((p, i) => (p.startsWith('{{') ? <mark key={i} className="rounded bg-ok/15 px-1 font-semibold text-ok">{p.slice(2, -2)}</mark> : <span key={i}>{p}</span>))}
      </p>
    )
  }
  if (card.type === 'tf') return <p className="text-[1.1rem] font-semibold">{/^v/i.test(card.back) ? 'Verdadeiro' : 'Falso'}</p>
  if (card.type === 'image_occlusion') return <p className="text-[1.15rem] font-semibold">{card.back}</p>
  return <p className="whitespace-pre-wrap text-[1.05rem] leading-relaxed">{card.back}</p>
}

/** Esquema visual + "Para lembrar" + "Por quê" — mostrados no verso. */
export function CardExtras({ card }: { card: TCard }) {
  const svg = useMemo(() => (card.visual ? sanitizeSvg(card.visual) : ''), [card.visual])
  return (
    <>
      {svg && <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-paper p-2 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full" role="img" aria-label="Esquema" dangerouslySetInnerHTML={{ __html: svg }} />}
      {card.mnemonic && (
        <div className="mt-3 rounded-lg bg-amber/10 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold"><Brain size={16} className="text-amber" aria-hidden /> Para lembrar</p>
          <p className="mt-1 whitespace-pre-wrap">{card.mnemonic}</p>
        </div>
      )}
      {card.explanation && <p className="mt-2 whitespace-pre-wrap text-sm text-muted"><b className="text-ink">Por quê: </b>{card.explanation}</p>}
    </>
  )
}

export const TYPE_LABEL: Record<string, string> = { qa: 'Pergunta e resposta', cloze: 'Lacuna', tf: 'Verdadeiro ou falso', number: 'Número', caso: 'Caso prático', desenho: 'Esboço', image_occlusion: 'Parte de desenho' }
