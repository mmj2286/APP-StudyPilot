import { useEffect, useState } from 'react'

/** Converte o texto digitado (aceita vírgula do teclado do iPhone) e limita ao intervalo permitido. */
export function parseNumberInput(text: string, min: number, max: number, step: number): number | null {
  const v = Number(text.trim().replace(',', '.'))
  if (text.trim() === '' || Number.isNaN(v)) return null
  const stepped = Math.round(v / step) * step
  return Math.min(max, Math.max(min, Number(stepped.toFixed(2))))
}

const fmt = (v: number) => String(v).replace('.', ',')

/**
 * Campo numérico com − e + (fácil no celular). O texto é editado livremente e só é salvo
 * ao sair do campo ou tocar em OK — antes, apagar o número para digitar outro era bloqueado.
 */
export function NumberField({ label, hint, value, onChange, step, min, max }: { label: string; hint?: string; value: number; onChange: (v: number) => void; step: number; min: number; max: number }) {
  const [draft, setDraft] = useState(fmt(value))
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (!editing) setDraft(fmt(value))
  }, [value, editing])

  function commit(text = draft) {
    setEditing(false)
    const v = parseNumberInput(text, min, max, step)
    if (v === null) return setDraft(fmt(value))
    setDraft(fmt(v))
    if (v !== value) onChange(v)
  }
  function bump(dir: 1 | -1) {
    const v = parseNumberInput(String(value + dir * step), min, max, step)
    if (v !== null && v !== value) onChange(v)
  }
  const stepBtn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-xl font-semibold text-navy disabled:opacity-40'

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`nf-${label}`} className="text-[0.95rem] font-medium">{label}</label>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label={`Diminuir ${label}`} disabled={value <= min} onClick={() => bump(-1)} className={stepBtn}>−</button>
          <input id={`nf-${label}`} type="text" inputMode="decimal" enterKeyHint="done" value={draft}
            onFocus={(e) => { setEditing(true); e.currentTarget.select() }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commit()}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            className="h-11 w-16 rounded-lg border border-line bg-paper px-2 text-center text-base" />
          <button type="button" aria-label={`Aumentar ${label}`} disabled={value >= max} onClick={() => bump(1)} className={stepBtn}>+</button>
        </div>
      </div>
      {hint !== undefined && <p className="mt-1 text-xs text-muted">{hint} <span className="whitespace-nowrap">(de {fmt(min)} a {fmt(max)})</span></p>}
    </div>
  )
}
