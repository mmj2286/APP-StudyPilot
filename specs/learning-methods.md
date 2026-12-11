# Métodos de aprendizagem e memorização — StudyPilot

> Spec de fundamentação. Define **quais técnicas o app usa, como e por quê**, priorizando as de maior evidência.
> Versão 2.0 · 11/12/2026 (§7)

## 1. Evidência que orienta o produto

| Técnica | Evidência | Decisão no app |
|---|---|---|
| **Autotestagem / recuperação ativa** (practice testing) | Utilidade **alta** na revisão de Dunlosky et al. (2013, *Psychological Science in the Public Interest*); respostas geradas (recordar, resposta curta) superam reconhecimento (múltipla escolha) | Núcleo do app: todo estudo termina em recuperação; cartões pedem resposta antes de mostrar o verso |
| **Prática distribuída / espaçamento** | Utilidade **alta** (Dunlosky et al., 2013); espaçar a recuperação, com intervalos longos, rende mais que espaçar releituras | Agendamento FSRS para cartões; questões erradas voltam em intervalos crescentes |
| **Reaprendizagem sucessiva** (successive relearning) | Recuperar corretamente o mesmo conteúdo **em várias sessões espaçadas** (Rawson & Dunlosky) dá retenção de longo prazo muito superior a "acertar uma vez" | Critério de aprendizagem: na 1ª sessão, o cartão só sai quando acertado; depois, precisa ser acertado de novo em ≥ 3 sessões espaçadas para contar como consolidado |
| **Prática intercalada** (interleaving) | Utilidade **moderada**; mais útil quando é preciso **discriminar** entre conceitos parecidos | Revisões misturam matérias; questões de "qual regra/norma/situação se aplica" vêm intercaladas |
| **Interrogação elaborativa / autoexplicação** | Utilidade **moderada** | Prompts "por quê?" e "qual a diferença?" em cartões de conceito; campo opcional "explique com suas palavras" |
| **Releitura e grifo** | Utilidade **baixa** como técnica isolada | O leitor de resumos existe, mas cada sessão de leitura termina com 3–5 perguntas de recuperação; grifos servem para **criar cartões**, não como fim |
| **Mnemônicos** (palavra-chave, acrônimos, imagens) | Úteis para listas arbitrárias e associações | Campo "dica mnemônica" no cartão (ex.: **AADDA** – alta pressão no HS; "ManVeTeDia" – brisa marítima), exibida só depois de errar |

## 2. Agendamento: FSRS
- Algoritmo FSRS (via `ts-fsrs`), que modela estabilidade e dificuldade de cada cartão e foi comparado publicamente com o SM-2 em históricos de milhares de usuários.
- **Retenção desejada padrão: 0,90.** Retenção mais alta encurta intervalos e aumenta a carga diária; mais baixa aumenta o esquecimento. O usuário pode ajustar entre 0,85 e 0,95, com a carga estimada mostrada.
- Notas: **Errei / Difícil / Bom / Fácil**. Errar gera *lapso* e registro no caderno de erros.

## 3. Regras de criação de bons cartões (aplicadas na validação de rascunhos)
1. **Uma informação por cartão** (princípio da informação mínima).
2. Pergunta específica, resposta curta e verificável (número, termo, condição).
3. Listas longas viram **cloze** ou vários cartões; nunca "cite os 8 itens".
4. Sempre com **fonte** (item + seção, ex.: "IV-4 · NORMAM-311, art. 2.48").
5. Conceitos parecidos ganham cartões de **contraste** ("ação direta × ação indireta").
6. Números importantes têm cartão próprio ("UKC líquido mínimo – ICORELS?" → "0,5 m (1,0 m em rocha)").
7. Imagens (bandeiras, marcas IALA, luzes RIPEAM) usam **oclusão**: esconder o nome/significado, não a figura.

## 4. Tipos de exercício por natureza do conteúdo

| Conteúdo | Exercício principal | Exemplo |
|---|---|---|
| Definições, termos | P&R curta | "O que é *fundo náutico*?" |
| Números e limites | Treino de números (resposta digitada) | "MM mínima (PIANC)?" → 5% T ou 0,6 m |
| Legislação | Cloze sobre texto oficial + "qual dispositivo?" | "A habilitação do prático é concedida por ___" |
| Classificações/sequências | Ordenar / associar | Fases do ciclo marítimo (Stopford) |
| Regras de manobra e situações | Questão de múltipla escolha intercalada | "Rebocador convencional com cabo na popa ao mudar de bordo…" |
| Sinais visuais | Imagem com oclusão | Bandeira do CIS → significado |

## 5. Rotina diária padrão (3 h)

| Bloco | Tempo | O que o app apresenta |
|---|---|---|
| 1. Aquecimento de revisão | 20 min | Cartões vencidos (FSRS), intercalados |
| 2. Conteúdo novo do plano | 90 min | Item do dia: ler o resumo por partes de ~15 min; ao fim de cada parte, 3–5 perguntas de recuperação; validar/criar os cartões da parte |
| 3. Prática | 40 min | Questões do item do dia + questões cumulativas de itens anteriores (intercaladas) |
| 4. Fechamento | 30 min | Caderno de erros (refazer o que errou hoje) **ou** inglês/SMCP (2× por semana) |

- **Hora extra:** o app oferece, nesta ordem: simulado curto, adiantar cartões novos do próximo item, revisão de legislação.
- **Dia perdido:** o app reduz cartões novos e prioriza vencidos; não acumula culpa nem "dívida" infinita.
- **Domingo (opcional):** simulado cumulativo de 30–40 questões + revisão do caderno de erros.

## 6. Plano anual (início 04/01/2027, 21 h/semana)

| Período | Foco | Distribuição semanal sugerida |
|---|---|---|
| Jan → meados de jul/2027 (~28 semanas) | Conteúdo da bibliografia na **ordem do Cronograma** (~330 h de conteúdo) | 12 h conteúdo novo · 6 h recuperação (cartões + questões) · 2 h inglês/SMCP · 1 h erros |
| Jul/2027 | Edital publicado: conferir itens/edições; ajustar | — |
| Jul → prova | Questões, simulados cumulativos e reaprendizagem do que estiver fraco | 4 h conteúdo fraco · 12 h questões/simulados · 3 h cartões · 2 h inglês |
| Últimas 2 semanas | Revisão final pelos cartões vencidos e caderno de erros; 1 simulado completo cronometrado | — |

O Cronograma original (planilha) é preservado; o plano ativo é uma **cópia rebaseada** para 04/01/2027 e 21 h/semana, mantendo a ordem e as horas de cada item.

## 7. Versão 2 dos cartões (11/12/2026, TD-24) — memorizar tudo, com variedade

Decisão do usuário: **cobrir todo o conteúdo que pode cair** (sem cortar por peso estimado), com cartões variados e técnicas de memorização. O conteúdo exclusivo da ZP-19 fica fora dos cartões (é da prova prático-oral).

| Técnica | Evidência | Como entra no cartão |
|---|---|---|
| Recuperação antes de ver (pré-teste, erro gerado) | Tentar responder antes de estudar, mesmo errando, melhora a lembrança depois do feedback (Kornell, Hays & Bjork 2009; Richland, Kornell & Kao 2009) | Todo cartão pede resposta antes de virar; cartões novos também |
| Reaprendizagem sucessiva | Acertar o mesmo item em várias sessões espaçadas (Rawson & Dunlosky) | FSRS + cartão errado volta na sessão |
| Codificação dupla e desenho | Desenhar o conteúdo melhora muito a lembrança, sem depender da qualidade do desenho (Wammes, Meade & Fernandes 2016; Fernandes et al. 2018) | Tipo **desenho** (✏️ "esboce no papel antes de virar") + campo **visual** (esquema SVG no verso) |
| Intercalação e contraste | Mais útil para categorias parecidas e fáceis de confundir (Brunmair & Richter 2019) | Cartões com etiqueta **contraste** ("qual a diferença…") e sessões intercaladas |
| Aplicação em situação | Prova cobra casos práticos | Tipo **caso** (⚖️): situação original → regra, órgão competente, consequência |
| Mnemônicos (siglas, frases, imagens, palavra-chave) | Úteis para listas e associações arbitrárias | Campo **Para lembrar**, mostrado sempre no verso (não só ao errar) |
| Método de loci | Treino de algumas semanas produz memórias duráveis (Dresler et al. 2017; Wagner et al. 2021) | **Navio da memória**: 12 estações fixas (Guia → Como memorizar) para listas ordenadas |
| Regras de formulação (Wozniak, 20 regras) | Informação mínima; evitar conjuntos; combater interferência | Listas viram vários **cloze sobrepostos** + uma pergunta-lista com mnemônico |
| Elaboração ("por quê?") | Utilidade moderada (Dunlosky et al. 2013) | Campo **Por quê** no verso quando a regra tem razão de ser |

Regras de redação da v2:
1. Cada resumo tem: perguntas diretas, lacunas, V/F com pegadinhas da prova, números, **contrastes**, **casos** (≥ 1 por seção relevante) e **esboços** onde houver estrutura visual (luzes, escada, organogramas, linhas do tempo).
2. Mnemônico só quando ajuda de verdade (listas, números, pares confundíveis); nunca forçado.
3. Casos são situações **originais** — nenhuma questão de prova é copiada.
4. Cartões que o usuário já validou não mudam de texto; só ganham dica, esquema e "por quê" se ainda não tiverem.

## Referências
- Dunlosky, J.; Rawson, K. A.; Marsh, E. J.; Nathan, M. J.; Willingham, D. T. *Improving Students' Learning With Effective Learning Techniques*. Psychological Science in the Public Interest, 14(1), 4–58, 2013.
- Rawson, K. A.; Dunlosky, J. Trabalhos sobre *successive relearning* (2011, 2013, 2022).
- Kornell, Hays & Bjork (2009); Richland, Kornell & Kao (2009) — efeito do pré-teste.
- Wammes, Meade & Fernandes (2016); Fernandes, Wammes & Meade (2018) — efeito do desenho.
- Brunmair & Richter (2019) — meta-análise da intercalação.
- Dresler et al. (2017); Wagner et al. (2021) — método de loci e memórias duráveis.
- Wozniak, P. *Effective learning: Twenty rules of formulating knowledge* (SuperMemo, 1999).
- Open Spaced Repetition — FSRS (algoritmo, benchmark e "optimal retention").
