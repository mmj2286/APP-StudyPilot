import { CONF_LABEL, CONF_LEVELS, CONF_SHORT, QUAD_HINT, QUAD_LABEL, type Conf, type Quadrant } from '../../domain/confidence'

const CONF_STYLE: Record<Conf, string> = {
  1: 'border-line bg-card text-ink', 2: 'border-line bg-card text-ink', 3: 'border-navy/40 bg-navy/5 text-navy', 4: 'border-navy bg-navy text-paper',
}
export const QUAD_STYLE: Record<Quadrant, string> = {
  dominio: 'bg-ok/15 text-ok', fragil: 'bg-amber/15 text-amber', lacuna: 'bg-line text-ink', ilusao: 'bg-bad/15 text-bad',
}

/** Pergunta de confiança antes de revelar a resposta (RF-14). `selected` marca a escolha (simulado). */
export function ConfidencePicker({ onPick, selected, compact, label = 'Antes de ver a resposta: quão seguro você está?' }: { onPick: (c: Conf) => void; selected?: number; compact?: boolean; label?: string }) {
  return (
    <div className={compact ? '' : 'mt-4'}>
      <p className={`mb-2 text-center ${compact ? 'text-xs' : 'text-sm'} text-muted`}>{label}</p>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Confiança">
        {CONF_LEVELS.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={selected === c} onClick={() => onPick(c)} title={CONF_LABEL[c]}
            className={`flex ${compact ? 'min-h-[40px]' : 'min-h-[56px]'} flex-col items-center justify-center rounded-xl border px-1 text-sm font-semibold ${selected === c ? 'ring-2 ring-amber ' : ''}${CONF_STYLE[c]}`}>
            {CONF_SHORT[c]}{!compact && <span className="text-[0.68rem] font-normal opacity-80">tecla {c}</span>}
          </button>
        ))}
      </div>
      {!compact && <p className="mt-2 text-center text-[0.72rem] text-muted">Dizer a confiança antes revela o que você acha que sabe e não sabe.</p>}
    </div>
  )
}

export function QuadBadge({ q, hint }: { q: Quadrant; hint?: boolean }) {
  return (
    <span className="inline-flex flex-col">
      <span className={`inline-block w-fit rounded-md px-1.5 py-0.5 text-xs font-semibold ${QUAD_STYLE[q]}`}>{QUAD_LABEL[q]}</span>
      {hint && <span className="mt-1 text-xs text-muted">{QUAD_HINT[q]}</span>}
    </span>
  )
}
