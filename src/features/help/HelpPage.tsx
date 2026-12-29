import { Link } from 'react-router-dom'
import { Card, Page } from '../../ui/Page'

const steps: { t: string; d: string }[] = [
  { t: '1. Todo dia: Hoje → Iniciar estudo de hoje', d: 'Escolha o tempo (3 h é o padrão) e siga os blocos: Revisão, Conteúdo novo, Prática e Fechamento. O cronômetro continua se você abrir o resumo ou os cartões; a barra azul no topo leva de volta.' },
  { t: '2. Conteúdo novo: leia por seção e teste-se', d: 'No resumo, leia uma seção, feche e tente lembrar o essencial. Depois confira, destaque o que esqueceu (selecione o texto) e toque em "Marcar como lida". Use "Testar esta seção" quando houver cartões.' },
  { t: '3. Cartões: tente lembrar antes de virar', d: 'Responda de cabeça (ou digite) e, para virar, diga quão seguro está: Chutei, Tenho dúvida, Razoavelmente seguro ou Certeza. Depois seja honesto: Errei, Difícil, Bom ou Fácil. O app agenda a próxima revisão (FSRS). Cartão errado volta na mesma sessão.' },
  { t: '4. Rascunhos: valide só o que vale memorizar', d: 'Estudar → Validar rascunhos, item a item na ordem do plano. ✓ aprova, ✎ edita (uma informação por cartão), ✕ rejeita. Nenhum rascunho entra na revisão sem você aprovar.' },
  { t: '5. Atrasou? Sem culpa', d: 'Se um dia ficar sem estudo, a tela Hoje oferece Recuperar, Empurrar ou Dividir. No Plano, "Reprogramar a partir de hoje" redistribui o que falta. A planilha original nunca muda.' },
  { t: '6. Celular e computador iguais', d: 'Com a sincronização ligada (Ajustes), tudo vai e volta pelo seu repositório privado no GitHub: progresso, cartões, notas, horas. No PC, conecte a pasta do projeto para abrir os PDFs originais.' },
  { t: '7. Segurança dos dados', d: 'Faça um backup de vez em quando (Ajustes → Exportar backup; no iPhone, salve no iCloud Drive). Restaurar guarda antes uma cópia automática.' },
]

/** Técnicas usadas nos cartões (TD-24). */
const techniques: { t: string; d: string }[] = [
  { t: 'Como o plano avança', d: 'Siga o item atual: 1) leia o resumo marcando as seções como lidas; 2) faça os cartões do item (botão "Fazer os cartões"). Com tudo lido e 90% dos cartões respondidos, o item conclui sozinho. No Plano e em Hoje aparece se você está adiantado, em dia ou atrasado.' },
  { t: 'Testar por bloco', d: 'No resumo, as seções são agrupadas em blocos de ~24 cartões. No fim de cada bloco, "Testar o bloco". Se preferir seguir lendo, os cartões não testados se somam no botão laranja do topo e no "Teste final" no fim do resumo. O tamanho do bloco muda em "Como estudar este resumo".' },
  { t: 'Mapa de conhecimento', d: 'Em Progresso → Mapa de conhecimento: veja quais conceitos sustentam outros e comece pela base fraca. Os cartões "Relacione…" treinam como um assunto explica o outro.' },
  { t: 'Partes em desenhos', d: 'Em Estudar → Identificar partes em desenhos: tente nomear cada número antes de tocar. Cada parte também vira um cartão que volta na revisão diária com só um "?" no desenho.' },
  { t: 'RIPEAM visual', d: 'Em Estudar → RIPEAM visual: consulte luzes, marcas e apitos por situação, ache a situação pelo que você vê ("O que vejo?") e treine no quiz. Ver de vários lados fixa os setores das luzes.' },
  { t: 'Calculadora de manobra', d: 'Em Estudar → Calculadora de manobra: squat, profundidade de entrada, águas rasas, curva de giro, rebocadores, amarra e estabilidade. Use "Treinar": faça a conta no papel antes de conferir o passo a passo.' },
  { t: 'Domínio em 3 dimensões', d: 'Um item só conta como aprendido quando você prova, com respostas recentes, que consegue memorizar (cartões), resolver (questões) e relacionar (casos e contrastes). Ler o resumo não basta. Veja em Progresso → Domínio por item.' },
  { t: 'Confiança antes da resposta', d: 'Dizer a confiança antes de ver a resposta separa o que você sabe do que só parece saber. Errar com certeza (ilusão de domínio) e acertar chutando (acerto frágil) voltam primeiro na revisão. Veja em Progresso → Confiança × resultado.' },
  { t: 'Lembrar antes de ver', d: 'Tente responder antes de virar, mesmo chutando. Tentar e errar, com a resposta logo em seguida, fixa mais do que só ler.' },
  { t: 'Acertar de novo em dias diferentes', d: 'Um acerto não basta: o conteúdo só fica quando você acerta em várias sessões espaçadas. O FSRS marca essas voltas.' },
  { t: 'Misturar assuntos parecidos', d: 'Os cartões de normas e regras vêm misturados e há cartões de contraste ("qual a diferença entre…"), porque a prova testa a distinção.' },
  { t: 'Casos práticos', d: 'Cartões ⚖️ trazem uma situação como as da prova: identifique a regra, o órgão competente e a consequência.' },
  { t: 'Esboçar e ver o esquema', d: 'Nos cartões ✏️, desenhe no papel antes de virar (luzes, escada, estrutura). Desenhar junta palavra, imagem e movimento e quase dobra a lembrança. O verso traz o esquema certo.' },
  { t: 'Para lembrar (mnemônicos)', d: 'Siglas, frases e imagens absurdas para listas e números arbitrários. Leia a dica, imagine a cena por 3 segundos e só então dê a nota.' },
]

/** Palácio da memória fixo: um passeio pelo navio, da proa à popa. Mnemônicos de listas ordenadas usam estas estações. */
export const SHIP_LOCI = ['Bulbo de proa', 'Escovém e âncora', 'Castelo (molinete)', 'Escotilhas de carga', 'Escada de prático no costado', 'Portaló', 'Acomodações', 'Passadiço (console)', 'Asa do passadiço', 'Mastro e luzes', 'Praça de máquinas', 'Leme e popa']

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
      <h2 className="mb-2 mt-6 text-lg font-semibold">Como memorizar</h2>
      <div className="space-y-3">
        {techniques.map((s) => (
          <Card key={s.t} className="p-4">
            <p className="font-semibold">{s.t}</p>
            <p className="mt-1 text-sm text-muted">{s.d}</p>
          </Card>
        ))}
        <Card className="p-4">
          <p className="font-semibold">Navio da memória</p>
          <p className="mt-1 text-sm text-muted">Para listas em ordem, os mnemônicos usam sempre o mesmo caminho pelo navio. Decore as 12 estações uma vez; depois "coloque" cada item numa estação, com uma imagem marcante, e percorra o navio para lembrar.</p>
          <ol className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            {SHIP_LOCI.map((l, i) => <li key={l}><b>{i + 1}.</b> {l}</li>)}
          </ol>
        </Card>
      </div>
      <Card className="mt-4 p-4 text-sm">
        <p className="font-semibold">Por que este método</p>
        <p className="mt-1 text-muted">Testar-se (lembrar sem olhar) e espaçar as revisões são as técnicas de maior efeito comprovado para memorizar; reler e grifar, sozinhos, rendem pouco. Por isso o app termina cada leitura com recuperação e agenda as revisões para pouco antes de você esquecer.</p>
      </Card>
      <Link to="/" className="mt-4 flex min-h-[48px] items-center justify-center rounded-xl bg-navy font-semibold text-paper">Ir para Hoje</Link>
    </Page>
  )
}
