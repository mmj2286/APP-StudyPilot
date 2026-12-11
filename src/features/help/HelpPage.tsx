import { Link } from 'react-router-dom'
import { Card, Page } from '../../ui/Page'

const steps: { t: string; d: string }[] = [
  { t: '1. Todo dia: Hoje → Iniciar estudo de hoje', d: 'Escolha o tempo (3 h é o padrão) e siga os blocos: Revisão, Conteúdo novo, Prática e Fechamento. O cronômetro continua se você abrir o resumo ou os cartões; a barra azul no topo leva de volta.' },
  { t: '2. Conteúdo novo: leia por seção e teste-se', d: 'No resumo, leia uma seção, feche e tente lembrar o essencial. Depois confira, destaque o que esqueceu (selecione o texto) e toque em "Marcar como lida". Use "Testar esta seção" quando houver cartões.' },
  { t: '3. Cartões: tente lembrar antes de virar', d: 'Responda de cabeça (ou digite), vire e seja honesto: Errei, Difícil, Bom ou Fácil. O app agenda a próxima revisão (FSRS). Cartão errado volta na mesma sessão.' },
  { t: '4. Rascunhos: valide só o que vale memorizar', d: 'Estudar → Validar rascunhos, item a item na ordem do plano. ✓ aprova, ✎ edita (uma informação por cartão), ✕ rejeita. Nenhum rascunho entra na revisão sem você aprovar.' },
  { t: '5. Atrasou? Sem culpa', d: 'Se um dia ficar sem estudo, a tela Hoje oferece Recuperar, Empurrar ou Dividir. No Plano, "Reprogramar a partir de hoje" redistribui o que falta. A planilha original nunca muda.' },
  { t: '6. Celular e computador iguais', d: 'Com a sincronização ligada (Ajustes), tudo vai e volta pelo seu repositório privado no GitHub: progresso, cartões, notas, horas. No PC, conecte a pasta do projeto para abrir os PDFs originais.' },
  { t: '7. Segurança dos dados', d: 'Faça um backup de vez em quando (Ajustes → Exportar backup; no iPhone, salve no iCloud Drive). Restaurar guarda antes uma cópia automática.' },
]

/** Guia rápido de uso (E6). */
export function HelpPage() {
  return (
    <Page title="Guia rápido" purpose="Como usar o StudyPilot em 2 minutos.">
      <div className="space-y-3">
        {steps.map((s) => (
          <Card key={s.t} className="p-4">
            <p className="font-semibold">{s.t}</p>
            <p className="mt-1 text-sm text-muted">{s.d}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-4 p-4 text-sm">
        <p className="font-semibold">Por que este método</p>
        <p className="mt-1 text-muted">Testar-se (lembrar sem olhar) e espaçar as revisões são as técnicas de maior efeito comprovado para memorizar; reler e grifar, sozinhos, rendem pouco. Por isso o app termina cada leitura com recuperação e agenda as revisões para pouco antes de você esquecer.</p>
      </Card>
      <Link to="/" className="mt-4 flex min-h-[48px] items-center justify-center rounded-xl bg-navy font-semibold text-paper">Ir para Hoje</Link>
    </Page>
  )
}
