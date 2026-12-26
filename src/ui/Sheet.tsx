import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

/** Painel que sobe do rodapé (celular) / janela central (desktop). */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', k)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className={`max-h-[88vh] w-full ${wide ? 'max-w-lg md:max-h-[90vh] md:max-w-5xl' : 'max-w-lg'} overflow-y-auto rounded-t-3xl bg-paper px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4 md:rounded-3xl`}>
        <div className="sticky top-0 -mx-5 mb-3 flex items-start justify-between gap-3 bg-paper px-5 pb-2 pt-1">
          <h2 className="text-lg font-semibold leading-snug">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted"><X size={22} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const field = 'mt-1 block min-h-[44px] w-full rounded-lg border border-line bg-card px-3 py-2 text-[0.95rem]'
export const btnPrimary = 'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 text-[0.95rem] font-semibold text-paper disabled:opacity-50'
export const btnSecondary = 'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-line bg-card px-4 text-[0.95rem] font-semibold text-navy'
