import { Check, X } from 'lucide-react'
import { LETTERS } from '../../domain/exam'

export type QV = { kind: string; stem: string; statements?: string[]; options: string[]; answer: number; explanation?: string; sourceLabel?: string; from?: string }

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

/** Questão no formato da prova: enunciado, afirmativas I–V e opções (a)–(e). */
/** split: no computador (≥ 1024 px) enunciado à esquerda e opções à direita, para caber na tela sem rolar. */
export function QuestionView({ q, chosen, onChoose, reveal, split, biblio }: { q: QV; chosen: number; onChoose?: (i: number) => void; reveal?: boolean; split?: boolean; biblio?: string }) {
  return (
    <div className={split ? 'lg:grid lg:grid-cols-2 lg:gap-8' : ''}>
      <div className={split ? 'lg:min-h-0 lg:overflow-y-auto lg:pr-1' : ''}>
      {biblio && <p className="mb-2 text-xs font-medium text-muted">Bibliografia: {biblio}</p>}
      <p className="whitespace-pre-line text-[1.02rem] leading-relaxed lg:text-[0.94rem] lg:leading-normal">{q.stem}</p>
      {q.statements && q.statements.length > 0 && (
        <ol className="mt-3 space-y-2 lg:space-y-1.5">
          {q.statements.map((s, i) => (
            <li key={i} className="flex gap-2 text-[0.98rem] leading-relaxed lg:text-[0.9rem] lg:leading-snug"><b className="w-8 shrink-0 text-right font-semibold">{ROMAN[i]})</b><span>{s}</span></li>
          ))}
        </ol>
      )}
      </div>
      <div className={split ? 'lg:min-h-0 lg:overflow-y-auto lg:pr-1' : ''}>
      <div className={`mt-4 grid gap-2 ${split ? 'lg:mt-0' : ''}`} role="radiogroup" aria-label="Opções">
        {q.options.map((o, i) => {
          const isChosen = chosen === i
          const right = reveal && i === q.answer
          const wrong = reveal && isChosen && i !== q.answer
          return (
            <button key={i} type="button" role="radio" aria-checked={isChosen} disabled={!onChoose} onClick={() => onChoose?.(i)}
              className={`flex min-h-[52px] items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-[0.97rem] leading-snug lg:min-h-[40px] lg:py-1.5 lg:text-[0.9rem] ${
                right ? 'border-ok bg-ok/10' : wrong ? 'border-bad bg-bad/10' : isChosen ? 'border-navy bg-navy/10' : 'border-line bg-card'}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${isChosen && !reveal ? 'bg-navy text-paper' : 'bg-line/70'}`}>{LETTERS[i]}</span>
              <span className="flex-1 pt-0.5">{o}</span>
              {right && <Check size={18} className="mt-1 shrink-0 text-ok" aria-label="correta" />}
              {wrong && <X size={18} className="mt-1 shrink-0 text-bad" aria-label="sua resposta" />}
            </button>
          )
        })}
      </div>
      {reveal && (q.explanation || q.sourceLabel) && (
        <div className="mt-3 rounded-xl bg-paper px-3 py-2 text-sm">
          {q.explanation && <p className="whitespace-pre-line"><b>Comentário: </b>{q.explanation}</p>}
          {q.sourceLabel && <p className="mt-1 text-xs text-muted">Fonte: {q.sourceLabel}{q.from === 'cartao' ? ' · questão gerada de cartão' : ''}</p>}
        </div>
      )}
      </div>
    </div>
  )
}
