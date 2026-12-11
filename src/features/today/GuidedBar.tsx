import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Pause, Timer } from 'lucide-react'
import { BLOCK_INFO } from '../../domain/day'
import { blockElapsedSec, fmtClock, useGuided } from '../../lib/guided'

/** Barra fina no topo com o bloco atual e o cronômetro, enquanto há estudo do dia em andamento. */
export function GuidedBar() {
  const g = useGuided()
  const { pathname } = useLocation()
  const show = !!g && g.current < g.blocks.length && pathname !== '/hoje/sessao'
  // outras barras fixas (ex.: a do leitor) ficam logo abaixo desta
  useEffect(() => {
    document.documentElement.style.setProperty('--guided-h', show ? '44px' : '0px')
    return () => document.documentElement.style.setProperty('--guided-h', '0px')
  }, [show])
  if (!g || !show) return null
  const b = g.blocks[g.current]!
  return (
    <Link to="/hoje/sessao" className="sticky top-0 z-30 flex min-h-[44px] items-center gap-2 bg-navy px-5 text-sm text-paper md:px-8">
      {g.runningSince ? <Timer size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
      <span className="min-w-0 flex-1 truncate">{BLOCK_INFO[b.key].name} · <span className="tabular-nums">{fmtClock(blockElapsedSec(g, g.current))}</span> de {b.plannedMin} min{!g.runningSince && ' (pausado)'}</span>
      <span className="font-semibold underline">Voltar ao dia</span>
    </Link>
  )
}
