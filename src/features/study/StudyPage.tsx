import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpenCheck, ClipboardList, Gavel, Layers, ListChecks, Plus, RotateCcw, Timer, Zap } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { studyCounts } from '../../data/cards'
import { errorBook } from '../../data/errors'
import { CardEditor } from './CardEditor'

const LENGTHS = [5, 10, 15, 20]
const later = [
  { name: 'Questões', icon: ClipboardList, desc: 'Provas oficiais 2006–2012 e questões por item.', stage: 'V2' },
  { name: 'Simulados', icon: Timer, desc: 'Prova cronometrada com correção por matéria.', stage: 'V3' },
]

export function StudyPage() {
  const c = useLiveQuery(studyCounts, [])
  const errs = useLiveQuery(async () => (await errorBook()).filter((e) => e.status === 'aberto').length, [])
  const [len, setLen] = useState(10)
  const [creating, setCreating] = useState(false)
  const ready = (c?.due ?? 0) + (c?.freshLimitLeft ?? 0)

  return (
    <Page title="Estudar" purpose="Revise os cartões de hoje: tente lembrar antes de virar; o app agenda a próxima revisão.">
      <Card className="mb-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><p className="text-2xl font-semibold text-navy">{c?.due ?? '–'}</p><p className="text-xs text-muted">vencidos</p></div>
          <div><p className="text-2xl font-semibold text-navy">{c?.freshLimitLeft ?? '–'}</p><p className="text-xs text-muted">novos hoje</p></div>
          <div><p className="text-2xl font-semibold text-navy">{c?.reviewedToday ?? '–'}</p><p className="text-xs text-muted">feitos hoje</p></div>
        </div>
        <p className="mb-2 mt-4 text-sm font-medium">Duração</p>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Duração da sessão">
          {LENGTHS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={len === m} onClick={() => setLen(m)}
              className={`min-h-[44px] rounded-xl text-sm font-semibold ${len === m ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{m} min</button>
          ))}
        </div>
        <Link to={`/estudar/sessao?min=${len}`} aria-disabled={!ready}
          className={`mt-3 flex min-h-[52px] items-center justify-center gap-2 rounded-xl px-4 text-[1rem] font-semibold ${ready ? 'bg-navy text-paper' : 'pointer-events-none bg-line text-muted'}`}>
          <Layers size={20} aria-hidden /> {ready ? `Revisar agora (${ready})` : 'Nada para revisar agora'}
        </Link>
        <Link to="/estudar/sessao?modo=1min" className="mt-2 flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line bg-card text-sm font-semibold text-navy">
          <Zap size={18} aria-hidden /> Revisão de 1 minuto
        </Link>
      </Card>

      <div className="mb-6 grid gap-2 sm:grid-cols-2">
        <Link to="/estudar/erros" className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line bg-card px-4">
          <BookOpenCheck size={20} className="text-navy" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block font-medium">Caderno de erros</span><span className="block text-xs text-muted">{errs ?? 0} {errs === 1 ? "aberto" : "abertos"} · refazer e anotar o porquê</span></span>
        </Link>
        <Link to="/estudar/inteligente" className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line bg-card px-4">
          <RotateCcw size={20} className="text-navy" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block font-medium">Revisão inteligente</span><span className="block text-xs text-muted">vencidos, erros recorrentes, itens fracos e próximos do plano</span></span>
        </Link>
        <Link to="/legislacao" className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line bg-card px-4">
          <Gavel size={20} className="text-navy" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block font-medium">Legislação</span><span className="block text-xs text-muted">texto oficial, lacunas e treino de prazos e artigos</span></span>
        </Link>
        <Link to="/estudar/validar" className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line bg-card px-4">
          <ListChecks size={20} className="text-navy" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block font-medium">Validar rascunhos</span><span className="block text-xs text-muted">{c?.drafts ?? 0} gerados dos resumos</span></span>
        </Link>
        <Link to="/estudar/cartoes" className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line bg-card px-4">
          <Layers size={20} className="text-navy" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block font-medium">Meus cartões</span><span className="block text-xs text-muted">{c?.total ?? 0} aprovados</span></span>
        </Link>
        <button type="button" onClick={() => setCreating(true)} className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line bg-card px-4 text-left">
          <Plus size={20} className="text-navy" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block font-medium">Criar cartão</span><span className="block text-xs text-muted">P&R, lacuna, V/F ou número</span></span>
        </button>
      </div>

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Em breve</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {later.map(({ name, icon: Icon, desc, stage }) => (
          <li key={name}>
            <Card className="flex h-full gap-3 p-4 opacity-80">
              <Icon size={22} strokeWidth={1.8} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              <div>
                <p className="font-medium">{name} <span className="ml-1 rounded-md bg-paper px-1.5 py-0.5 text-[0.7rem] text-muted">{stage}</span></p>
                <p className="mt-0.5 text-sm text-muted">{desc}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {creating && <CardEditor initial={{ type: 'qa' }} onClose={() => setCreating(false)} />}
    </Page>
  )
}
