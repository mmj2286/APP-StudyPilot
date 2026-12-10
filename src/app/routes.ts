import { CalendarDays, GraduationCap, Library, LineChart, Sun, type LucideIcon } from 'lucide-react'

export type Section = {
  path: string
  label: string
  title: string
  purpose: string
  icon: LucideIcon
}

/** As 5 seções principais (spec overview §Navegação). */
export const sections: Section[] = [
  { path: '/', label: 'Hoje', title: 'Hoje', purpose: 'Comece por aqui: o app monta o seu estudo do dia em blocos.', icon: Sun },
  { path: '/plano', label: 'Plano', title: 'Plano de estudos', purpose: 'Veja o que estudar em cada dia e semana, a partir de 04/01/2027.', icon: CalendarDays },
  { path: '/biblioteca', label: 'Biblioteca', title: 'Biblioteca', purpose: 'Os 85 itens da bibliografia, com resumo, cartões e domínio de cada um.', icon: Library },
  { path: '/estudar', label: 'Estudar', title: 'Estudar', purpose: 'Escolha um modo de prática: cartões, questões, legislação, revisão ou simulado.', icon: GraduationCap },
  { path: '/progresso', label: 'Progresso', title: 'Progresso', purpose: 'Acompanhe horas, retenção e o domínio real de cada assunto.', icon: LineChart },
]
