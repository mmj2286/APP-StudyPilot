import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Dumbbell, Gavel } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { listNorms, provisionCounts } from '../../data/legis'
import { listBibItems } from '../../data/library'

/** Legislação (RF-07): as normas do edital com o texto oficial vigente, árvore, lacunas e treino rápido. */
export function LegisPage() {
  const data = useLiveQuery(async () => {
    const [norms, counts, bib] = await Promise.all([listNorms(), provisionCounts(), listBibItems()])
    const order = new Map(bib.map((b, i) => [b.itemCode, i]))
    return { norms: norms.sort((a, b) => (order.get(a.itemCode) ?? 999) - (order.get(b.itemCode) ?? 999) || a.title.localeCompare(b.title)), counts }
  }, [])

  const pend = data?.norms.filter((n) => n.status === 'pendente').length ?? 0
  return (
    <Page title="Legislação" purpose="Leia o texto oficial vigente, crie lacunas nos artigos que quiser e treine prazos e artigos.">
      <Link to="/legislacao/treino" className="mb-2 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-navy px-4 text-[1rem] font-semibold text-paper">
        <Dumbbell size={20} aria-hidden /> Treino rápido (todas as normas)
      </Link>
      <p className="mb-4 text-xs text-muted">10 perguntas: números escondidos (prazos, quantidades, limites) e "qual artigo trata disso?". Os erros vão para o caderno de erros.</p>
      {pend > 0 && (
        <Card className="mb-4 border-amber/50 bg-amber/10 p-4">
          <p className="text-sm font-medium">{pend === 1 ? '1 norma tem nova versão pendente.' : `${pend} normas têm nova versão pendente.`} Abra, compare e valide para atualizar o texto.</p>
        </Card>
      )}
      {!data ? <p className="text-sm text-muted">Carregando…</p> : data.norms.length === 0 ? (
        <Card><p className="text-sm text-muted">Nenhuma norma importada ainda. Elas chegam pela sincronização com o repositório de dados.</p></Card>
      ) : (
        <ul className="grid gap-2">
          {data.norms.map((n) => (
            <li key={n.id}>
              <Link to={`/legislacao/${encodeURIComponent(n.id)}`} className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3">
                <Gavel size={20} className="shrink-0 text-navy" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium leading-snug">{n.title}</span>
                  <span className="block text-xs text-muted">{n.itemCode} · {data.counts.get(n.id) ?? 0} dispositivos · {n.versionLabel}</span>
                </span>
                {n.status === 'pendente' && <span className="shrink-0 rounded-md bg-amber/15 px-1.5 py-0.5 text-[0.7rem] font-semibold text-amber">nova versão</span>}
                <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}
