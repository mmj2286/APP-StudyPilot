import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { RotateCcw } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { btnPrimary } from '../../ui/Sheet'
import { smartQueue } from '../../data/mastery'
import { reasonCounts, type SmartReason } from '../../domain/smart'

const TIERS: { r: SmartReason; label: string; desc: string }[] = [
  { r: 'vencido', label: 'Vencidos', desc: 'a revisão marcada já chegou' },
  { r: 'recorrente', label: 'Erros recorrentes', desc: '2+ erros ainda abertos no caderno' },
  { r: 'fraco', label: 'Baixo domínio', desc: 'itens que ainda não chegaram a "Em consolidação"' },
  { r: 'novo', label: 'Novos', desc: 'na ordem do plano, dentro do limite diário' },
  { r: 'plano', label: 'Próximos do plano', desc: 'já vistos, dos próximos itens do plano' },
  { r: 'antigo', label: 'Conteúdo antigo', desc: 'sem revisão há 21+ dias, os menos lembrados primeiro' },
]
const MINUTES = [10, 20, 30, 45]

/** Revisão inteligente (RF-10): mostra a fila por faixa e inicia a sessão pelo tempo escolhido. */
export function SmartPage() {
  const counts = useLiveQuery(async () => reasonCounts(await smartQueue()), [])
  const [min, setMin] = useState(20)
  const total = counts ? Object.values(counts).reduce((a, b) => a + (b ?? 0), 0) : 0
  return (
    <Page title="Revisão inteligente" purpose="Uma fila só, na ordem que mais rende: primeiro o que vence, depois o que você erra e o que está fraco.">
      <p className="mb-2 text-sm font-medium">Tempo</p>
      <div className="mb-4 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Tempo da sessão">
        {MINUTES.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={min === m} onClick={() => setMin(m)}
            className={`min-h-[48px] rounded-xl font-semibold ${min === m ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{m} min</button>
        ))}
      </div>
      <Link to={total ? `/estudar/sessao?modo=inteligente&min=${min}` : '#'} aria-disabled={!total}
        className={`${btnPrimary} mb-4 ${total ? '' : 'pointer-events-none opacity-50'}`}><RotateCcw size={20} aria-hidden /> Começar revisão inteligente</Link>
      <Card className="p-0">
        <ol className="divide-y divide-line">
          {TIERS.map((t, i) => (
            <li key={t.r} className="flex items-center gap-3 px-4 py-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy/10 text-sm font-semibold text-navy">{i + 1}</span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{t.label}</span><span className="block text-xs text-muted">{t.desc}</span></span>
              <span className="text-lg font-semibold text-navy">{counts ? counts[t.r] ?? 0 : '…'}</span>
            </li>
          ))}
        </ol>
      </Card>
      <p className="mt-3 text-xs text-muted">Cada faixa é intercalada por matéria e cada cartão mostra por que está na fila. A sessão para quando o tempo acaba; o que sobrar continua na fila.</p>
    </Page>
  )
}
