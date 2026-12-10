import { BookOpenCheck, ClipboardList, Gavel, Layers, RotateCcw, Timer } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { sections } from '../../app/routes'
const s = sections[3]!
const modes = [
  { name: 'Cartões', icon: Layers, desc: 'Lembre a resposta antes de virar. O app agenda a próxima revisão.', stage: 'E4' },
  { name: 'Questões', icon: ClipboardList, desc: 'Provas oficiais 2006–2012 e questões por item.', stage: 'V2' },
  { name: 'Legislação', icon: Gavel, desc: 'Lacunas no texto oficial, números e "qual dispositivo?".', stage: 'V2' },
  { name: 'Revisão', icon: RotateCcw, desc: 'Fila única: vencidos, erros recorrentes e assuntos fracos.', stage: 'V2' },
  { name: 'Simulados', icon: Timer, desc: 'Prova cronometrada com correção por matéria.', stage: 'V3' },
  { name: 'Caderno de erros', icon: BookOpenCheck, desc: 'Tudo o que você errou, para refazer.', stage: 'V2' },
]
export function StudyPage() {
  return (
    <Page title={s.title} purpose={s.purpose}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {modes.map(({ name, icon: Icon, desc, stage }) => (
          <li key={name}>
            <Card className="flex h-full gap-3 p-4">
              <Icon size={22} strokeWidth={1.8} className="mt-0.5 shrink-0 text-navy" aria-hidden />
              <div>
                <p className="font-medium">{name} <span className="ml-1 rounded-md bg-paper px-1.5 py-0.5 text-[0.7rem] text-muted">{stage}</span></p>
                <p className="mt-0.5 text-sm text-muted">{desc}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </Page>
  )
}
