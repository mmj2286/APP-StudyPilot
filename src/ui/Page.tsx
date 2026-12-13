import type { ReactNode } from 'react'

/** Cabeçalho padrão: título + objetivo em uma frase (constituição, art. 3º). */
export function Page({ title, purpose, children, action, wide }: { title: string; purpose: string; children?: ReactNode; action?: ReactNode; wide?: boolean }) {
  return (
    <section className={`mx-auto w-full ${wide ? 'max-w-6xl' : 'max-w-3xl'} px-5 pb-8 pt-2 md:px-8 md:pt-2`}>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[1.65rem] font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-[0.95rem] leading-snug text-muted">{purpose}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-card p-5 ${className}`}>{children}</div>
}

/** Aviso de funcionalidade ainda não entregue, com a etapa do plano. */
export function Upcoming({ stage, what }: { stage: string; what: string }) {
  return (
    <Card className="border-dashed">
      <p className="text-sm font-medium text-navy">Chega na etapa {stage}</p>
      <p className="mt-1 text-sm text-muted">{what}</p>
    </Card>
  )
}
