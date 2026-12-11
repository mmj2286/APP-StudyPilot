import { parseCloze } from '../../domain/session'
import type { TCard } from '../../data/cards'

/** Mostra a frente ou o verso de um cartão conforme o tipo. */
export function CardFront({ card }: { card: TCard }) {
  if (card.type === 'cloze') return <p className="whitespace-pre-wrap text-[1.12rem] leading-relaxed">{parseCloze(card.front).front}</p>
  if (card.type === 'tf') return <p className="whitespace-pre-wrap text-[1.12rem] leading-relaxed"><span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">Verdadeiro ou falso?</span>{card.front}</p>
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
  return <p className="whitespace-pre-wrap text-[1.05rem] leading-relaxed">{card.back}</p>
}

export const TYPE_LABEL: Record<string, string> = { qa: 'Pergunta e resposta', cloze: 'Lacuna', tf: 'Verdadeiro ou falso', number: 'Número' }
