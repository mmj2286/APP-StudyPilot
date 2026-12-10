# PRODUCT_REQUIREMENTS — StudyPilot

> Fase 0 (Discovery) · versão 0.1 · 10/12/2026 · status: **aguardando aprovação**
> Base: "Especificação do Produto v1.0" (RF-01 a RF-12) + inventário de `PROJECT_CONTEXT.md`.

## 1. Escopo confirmado

Os 12 módulos e as 15 regras de negócio da especificação v1.0 são mantidos integralmente. Este documento registra **interpretações, lacunas e melhorias propostas**; os requisitos detalhados irão para `specs/functional-requirements.md` na Fase 1.

## 2. Interpretações adotadas (sujeitas à aprovação)

| # | Requisito | Interpretação |
|---|---|---|
| I-1 | RF-02 "importar o planejamento existente" | Fonte = aba **Cronograma** da planilha. Cada linha (semana) vira um *bloco semanal*; cada trecho "`IV-4 NORMAM-311/DPC (11h)`" vira um `StudyPlanItem` ligado ao item `IV-4`, com `estimatedMinutes = 660`. Inglês/SMCP e Revisão viram itens próprios da semana. As datas originais ficam **imutáveis**; reprogramação gera um novo registro (`rescheduledTo`) e preserva o histórico. |
| I-2 | RF-02 visão diária | Derivada: o app sugere uma distribuição dos itens da semana pelos dias (configurável: dias de estudo e horas/dia). A sugestão não altera o plano original. |
| I-3 | RF-03 hierarquia | `Matéria (I–VII) → Item da bibliografia (ex.: IV-4) → Capítulo/Seção → Assunto → Subassunto`. O código do item é a chave de rastreabilidade em todo o app. |
| I-4 | RF-04 PDF/DOCX | DOCX dos resumos → Markdown por **script offline** (Python, executado pelo Claude Code/usuário), gerando um "pacote de conteúdo" JSON. O DOCX original nunca é alterado; cada resumo derivado guarda `sourceFile`, `sourceHash` e `extractedAt`. PDFs de livros **não** são carregados no app (tamanho/direitos); ficam como referência com caminho do arquivo. |
| I-5 | RF-05/RF-06 conteúdo inicial | O app não usa IA em tempo de execução. Rascunhos de flashcards e questões podem ser gerados **fora do app** (pelo Claude Code, a partir dos resumos e normas), sempre com `origin = "gerado"` e `validationStatus = "rascunho"`; só entram nas revisões depois de aprovados pelo usuário (regras 13 e 14). |
| I-6 | RF-06 provas oficiais | Questões das provas 2006–2012 entram com `origin = "oficial"`, ano e número; o gabarito oficial é preservado. Questões cuja base normativa mudou (ex.: NORMAM-08 → 204, A.817 → MSC.530) recebem `status = "desatualizada"` com nota, sem apagar o original. |
| I-7 | RF-07 legislação | Texto dos dispositivos extraído dos PDFs oficiais da pasta `normas_vigentes` (ex.: Lei 9.537/97 compilada, Lei 14.813/24, NORMAM-311). Cada dispositivo tem `versionLabel` (ex.: "NORMAM-311 Mod 20"). Cloze e exercícios de números só usam texto cadastrado. |
| I-8 | RF-12 transferência PC↔iPhone | Backup JSON exportado/importado pelo app de Arquivos/iCloud Drive. Sem servidor. |
| I-9 | RF-11 domínio | Indicador em **5 níveis legíveis** (Não iniciado · Estudado · Revisado · Em consolidação · Dominado), calculado por regras explícitas (ver §5), nunca um percentual "preciso". |

## 3. Lacunas e ambiguidades encontradas

1. **Início em jan/2027 × Cronograma a partir de 16/11/2026** (P1).
2. **Granularidade semanal** do plano × visões diárias pedidas (resolvido por I-2).
3. **Domínio**: a spec pede evidências, mas não define limiares → proposta em §5.
4. **Questões "de terceiros"** (Guido, Hércules, cursos): não são oficiais nem internas; criar `origin = "terceiros"`.
5. **Imagens** (bandeiras do CIS, marcas IALA, luzes e marcas do RIPEAM, figuras de manobra): muito cobradas e não previstas em detalhe → flashcards de imagem (RF-05 tipo 8) precisam de um repositório de mídias com origem.
6. **Prova prático-oral da ZP-19** não está no escopo da spec → sugerido como módulo futuro.
7. **Edital 2027** (previsto para jul/2027, semana 34 do Cronograma) pode mudar a bibliografia → o app precisa suportar "bibliografia versionada" (itens incluídos/excluídos por edital).

## 4. Melhorias propostas (para memorizar e praticar mais)

| # | Melhoria | Por quê | Fase |
|---|---|---|---|
| M-1 | **Pacote de conteúdo inicial**: rascunhos de flashcards gerados a partir das seções "Pontos p/ decorar" e das marcas ★ dos resumos (centenas de cartões já prontos para validar) | Sem isso o módulo de flashcards começa vazio; criar 1.500 cartões à mão é inviável | MVP |
| M-2 | **Importação das provas oficiais 2006–2012** com classificação por item da bibliografia | Mostra o que mais cai e permite treino real desde o início | V2 (preparar no MVP) |
| M-3 | **Treino de números** ("quanto/qual prazo/qual limite") alimentado automaticamente pelos valores em negrito dos resumos e normas | Números são o tipo de questão mais cobrado na praticagem (UKC, distâncias, prazos, percentuais) | V2 |
| M-4 | **Flashcards de imagem com oclusão** (bandeiras CIS, sinais IALA, luzes/marcas RIPEAM, sinais sonoros) | Conteúdo visual é recorrente nas provas | V2 |
| M-5 | **Modo "1 minuto"** no iPhone: sessão de 5 cartões vencidos com um toque, ideal para filas e intervalos | Aumenta a frequência de revisão sem planejar | MVP |
| M-6 | **Lembrete de backup** (ex.: a cada 7 dias ou 200 revisões) e exportação automática ao fechar sessões longas | Sem login, o backup é a única proteção | MVP |
| M-7 | **Caderno ZP-19** (conhecimento local: canal de acesso, molhes, Lagoa dos Patos, ventos, NPCP-RS) com flashcards próprios | Prepara a prova prático-oral da ZP escolhida | V3 |
| M-8 | **Bibliografia versionada por edital** e alerta "edital publicado: revisar itens" | Edital 2027 previsto para julho | V2 |
| M-9 | **Sessão intercalada** (mistura de matérias) como padrão das revisões | Interleaving melhora a retenção para prova | MVP |
| M-10 | **Explique com suas palavras**: campo de resposta livre antes de virar o cartão (elaboração), com autoavaliação | Ativa a elaboração (§9.4) sem IA | V2 |

## 5. Regra proposta para o nível de domínio (por assunto/item)

| Nível | Evidência mínima |
|---|---|
| Não iniciado | sem sessão de estudo registrada |
| Estudado | ≥ 1 sessão de estudo (leitura/resumo) registrada |
| Revisado | estudado **e** ≥ 1 revisão ativa (flashcards ou questões) |
| Em consolidação | ≥ 70% de acerto nas últimas tentativas **e** ≥ 2 dias distintos de revisão |
| Dominado | ≥ 85% de acerto em ≥ 10 tentativas, distribuídas em ≥ 3 dias com ≥ 7 dias entre a primeira e a última, retenção estimada (FSRS) ≥ 0,85 nos cartões do assunto **e** nenhum erro recorrente aberto |

Os limiares ficarão em `settings` (ajustáveis) e a tela mostrará *por que* o assunto está naquele nível.

## 6. Critérios de aceite da Fase 0

- [ ] O usuário entende e aprova escopo, interpretações I-1 a I-9 e melhorias M-1 a M-10 (ou indica quais remover).
- [ ] O usuário aprova a arquitetura de `TECHNICAL_DECISIONS.md`.
- [ ] O usuário responde às perguntas abaixo.

## 7. Respostas do usuário (10/12/2026)

- **P1:** início do plano ativo em **janeiro/2027** (segunda-feira, 04/01/2027); o Cronograma original é preservado e rebaseado.
- **P2:** aceita hospedagem gratuita só com o código; tem conta no GitHub.
- **P3:** código em `PROJETO PRATICAGEM 2027/APP-StudyPilot`.
- **P4:** autoriza rascunhos gerados de cartões e questões, sempre para validação.
- **Novo requisito:** capacidade de **3 h/dia** com horas extras eventuais; app simples, explicativo e direto; usar as técnicas de memorização com melhor evidência (ver `specs/learning-methods.md`).

## 8. Perguntas originais (respondidas acima)

- **P1 – Datas do plano:** usar as datas da planilha (início 16/11/2026, hoje semana 4) ou deslocar todo o cronograma para começar em janeiro/2027?
- **P2 – Hospedagem para o iPhone:** aceita publicar **só o código** (sem nenhum conteúdo) em hospedagem gratuita com HTTPS (GitHub Pages ou Cloudflare Pages)? O conteúdo entra no app pelo arquivo de pacote/backup. Tem conta no GitHub?
- **P3 – Local do repositório:** criar em `PROJETO PRATICAGEM 2027/StudyPilot` (pasta já conectada) ou em outra pasta?
- **P4 – Conteúdo gerado:** autoriza que o Claude Code gere rascunhos de flashcards e questões a partir dos resumos e normas, sempre marcados "rascunho – validar"?
