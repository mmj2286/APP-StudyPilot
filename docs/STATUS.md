# Estado da implementação

| Etapa | Situação | Data |
|---|---|---|
| Fase 0 – Discovery | ✅ aprovada | 10/12/2026 |
| Fase 1 – Constituição e specs | ✅ entregue | 10/12/2026 |
| Fase 2 – Plano de implementação | ✅ entregue (`docs/implementation-plan.md`) | 10/12/2026 |
| E0 – Esqueleto, navegação, PWA, CI | ✅ publicado em https://mmj2286.github.io/APP-StudyPilot/ (CI verde) | 10/12/2026 |
| E1 – Dados e backup | ✅ entregue (16 testes) | 10/12/2026 |
| E1.5 – Sincronização entre aparelhos | ✅ validada pelo usuário no iPhone e no PC (28 testes) | 10/12/2026 |
| E2 – Planilha → Biblioteca e Plano | ✅ entregue (40 testes); dados gravados no repositório privado | 10/12/2026 |
| E3 – Resumos e PDFs originais | ✅ entregue (45 testes) | 11/12/2026 |
| E4 – Cartões e FSRS | ✅ entregue (55 testes) | 11/12/2026 |
| E5 – Hoje e sessão guiada | ✅ entregue (60 testes) | 11/12/2026 |
| E6 – iPhone e entrega do MVP | ✅ **aprovado no iPhone pelo usuário** (65 testes + 7 fluxos WebKit) — V1 concluída | 12/12/2026 |
| V2 – E8 caderno de erros | ✅ entregue 0.10.0 (TD-27, F-09) | 12/12/2026 |
| V2 – E9 legislação (12 normas, árvore, lacunas, treino de números e "qual artigo?", versão pendente) | ✅ entregue 0.11.0 (TD-28, F-12) | 12/12/2026 |
| V2 – E10 revisão inteligente + E11 domínio por item | ✅ entregue 0.12.0 (TD-29, F-13) | 12/12/2026 |
| V2 – E7 provas 2006–2012 | ❌ cancelado pelo usuário (12/12/2026): provas só como referência de formato | — |
| Computador: barra lateral e Ajustes fixos | ✅ 0.14.2 (TD-34) | 14/12/2026 |
| Leitor: continuar de onde parou, inclusive trocando de aparelho | ✅ 0.14.0 / 0.14.1 (TD-33, F-15) | 14/12/2026 |
| E12 simulados + banco de questões inéditas | ✅ motor 0.13.0 (TD-30, F-14); **banco completo: 1.000 questões conferidas** (TD-35) — cobre 1 questão nova por simulado quinzenal em cada item | 15/12/2026 |
| V3 – E13 índice de confiança | ✅ 0.15.0 (TD-36, RF-14) — cartões, treino de questões e simulado; caderno de erros "errou com certeza"; faixas ilusão/frágil na revisão; Progresso → Confiança × resultado | 16/12/2026 |
| V3 – E14 domínio em 3 dimensões | ✅ 0.16.0 (TD-37, RF-15) — memorizar · resolver · relacionar; "aprendido de verdade"; Dominado exige as 3 | 16/12/2026 |
| V3 – E15 calculadora de manobra | ✅ 0.17.0 (TD-38, RF-16) — 7 calculadoras com passo a passo, desenho e treino | 16/12/2026 |
| V3 – E16 RIPEAM visual | ✅ 0.18.0 (TD-39, RF-17) — 43 situações no repositório privado; consultar, "O que vejo?", quiz com confiança | 16/12/2026 |
| V3 – E17 identificar partes em desenhos | ✅ 0.19.0 (TD-40, RF-18) — 6 desenhos próprios, 61 cartões com FSRS | 16/12/2026 |
| V3 – E18 mapa de conhecimento | ✅ 0.20.0 (TD-41, RF-19) — 26 conceitos, 32 dependências, cartões de relação | 16/12/2026 |
| V3 – E21 andamento do plano (adiantado/atrasado, item atual, status automático) | ✅ 0.23.0 (TD-44, RF-22) | 29/12/2026 |
| V3 – E20 desempenho por bloco/resumo/matéria + modal da Biblioteca | ✅ 0.22.0 (TD-43, RF-21) | 26/12/2026 |
| V3 – E19 blocos de teste + formatação dos resumos | ✅ 0.21.0 (TD-42, RF-20) — testes por bloco (~24 cartões), pendentes somados; 647 seções reformatadas | 18/12/2026 |

## E0 — verificação
- [x] `npm test` (7 testes) e `npm run build` OK; service worker e manifest gerados.
- [x] Telas com título + objetivo em uma frase; barra inferior (iPhone) e lateral (desktop) conferidas em 430×932 e 1280×800.
- [x] Publicado no GitHub Pages via GitHub Actions (testes + build + deploy).
- [x] Instalado e testado em modo avião no iPhone. (12/12/2026)

## E1 — verificação
- [x] Esquema Dexie v1 (14 tabelas + cópias automáticas) e esquemas Zod para todas as entidades do MVP.
- [x] Exportar → apagar → restaurar devolve registros idênticos (teste automatizado).
- [x] Arquivo inválido, de outro app ou de versão mais nova é recusado sem alterar dados.
- [x] Restaurar mostra prévia por tabela e exige confirmação; cópia automática antes (até 3), com "Voltar".
- [x] `navigator.storage.persist()` solicitado e situação exibida; lembrete de backup na tela Hoje (padrão 7 dias, só quando há dados de estudo).
- [x] Configurações: horas/dia (3), cartões novos/dia (20), retenção (90%), lembrete (7 dias).
- [x] Fluxo exportar → escolher arquivo → prévia testado no navegador (430×932).
- [x] Conferir no iPhone: "Salvar em Arquivos" (12/12/2026); restaurar fica para quando precisar (substitui também o PC).

## Correção pós-E1 (10/12/2026)
- [x] Atualização automática do app instalado (TD-15) e versão visível em Ajustes.

## E1.5 — verificação
- [x] Dexie v2 (tabela local `device`) com teste de migração.
- [x] Motor de sincronização (API Git do GitHub, commit único, repetição em conflito, substituição após restaurar) — 9 testes com GitHub simulado.
- [x] Ajustes → Sincronização: testar e ativar, chave mascarada, última sincronização, erro, "Sincronizar agora", desligar.
- [x] Aviso na restauração quando a sincronização está ligada.
- [x] Usuário: `studypilot-dados` criado, sincronização ativada no computador e no iPhone e conferida (10/12/2026).

## Correção pós-E1.5 (10/12/2026)
- [x] "Seu ritmo de estudo" não aceitava edição: o campo recusava cada tecla intermediária (apagar o número, vírgula do iPhone, "9" a caminho de "90"). Agora o texto é livre e salvo ao sair do campo/OK, aceita vírgula, limita ao intervalo e tem botões − e + (3 testes novos; 28 no total).

## E2 — verificação
- [x] `tools/extract_plan.py` + `tools/publish-plan.ts`: 7 matérias, 85 itens, 51 semanas originais (191 trechos), 81 itens no plano ativo (363 h). IV-5, IV-7, IV-13 e V-4 ficam só na Biblioteca (duplicados na planilha).
- [x] Reimportação idempotente; preserva registros editados no app (teste).
- [x] Sincronização valida tudo que recebe (Zod); inválido → nada muda.
- [x] Biblioteca: busca, filtros (sem resumo, a obter, arquivados), cobertura, editar, incluir, arquivar/restaurar.
- [x] Plano: semanas, ordem (↑↓), situação, horas, mover para semana, incluir/retirar item, reprogramar a partir de hoje, histórico, planilha original intacta, comparação de datas.
- [x] Conferido em 430×932 com os dados reais (restaurados localmente, sem publicar nada).
- Observação: com 12 h/semana o conteúdo termina em 03/08/2027 (planilha: 18/07/2027); com 13 h/semana termina em meados de julho — ajuste em Plano.
- [x] Usuário: conferir Biblioteca e Plano no iPhone e no PC após a sincronização. (12/12/2026)

## E3 — verificação
- [x] `convert_summaries.py` + `publish-summaries.ts`: 73 resumos, 869 seções, 78 imagens (1,2 MB), ~4 MB de texto; reimportação idempotente.
- [x] Ignorados (não citados na planilha; versões antigas): 15 - SFM, 4 - CAJATY, 3 - BTM, 13 - PUBLICACOES DHN, 14 - SAR.
- [x] PDFs: 69 dos 85 itens com PDF encontrado na pasta (os demais: material a obter, itens "ver X-n" ou pasta inteira).
- [x] Conferido em 430×932: leitura, sumário, busca, destaque, lida.

## E4 — verificação
- [x] FSRS (`ts-fsrs` 5, retenção de Ajustes, passos 1 min/10 min) com testes de referência; estado + log por resposta.
- [x] Fila: vencidos intercalados por matéria + novos no limite diário, na ordem do plano; cartão errado volta na mesma sessão.
- [x] Sessões 5/10/15/20 min, 1 minuto (só vencidos), testar seção; atalhos de teclado no PC (espaço, 1–4).
- [x] 1.704 rascunhos gerados (1.052 lacunas, 652 P&R; 244 com ★) em 67 itens, gravados no repositório privado; validação ✓/✎/✕ por item na ordem do plano.
- [x] Criar cartão a partir de trecho do resumo; "Testar esta seção"; "Revisão de 1 minuto" na tela Hoje.
- [x] Conversor: títulos sem conteúdo unidos ao seguinte (805 seções).

## E5 — verificação
- [x] "Iniciar estudo de hoje" com escolha de tempo (30 min/1 h/2 h/3 h), 4 blocos, cronômetro com pausa, concluir bloco, hora extra, encerrar; barra do cronômetro em todas as telas.
- [x] Sessões gravadas por bloco; horas hoje/semana/mês e sequência testadas com sessões simuladas.
- [x] Dia perdido: Recuperar/Empurrar/Dividir (teste da detecção e da diluição); plano original intacto.
- [x] Hoje: item do dia pelo plano, até 3 alertas (backup, vencidos, rascunhos do item).
- [x] Progresso básico com retenção real.

## E6 — verificação
- [x] Playwright F-01…F-06 passam localmente (Chrome 430×932) e no CI (WebKit / iPhone 14 Pro Max) antes do deploy.
- [x] Ajustes de iPhone (zoom em campos, toque, barras fixas), boas-vindas, guia rápido.
- [x] README completo; `docs/IPHONE_CHECKLIST.md`.
- [x] Usuário: checklist no iPhone real. (12/12/2026)

## Cartões reescritos (TD-23)
- [x] Lote 1 (11/12/2026): IV-4, IV-8/9/10/11, IV-2, IV-3, IV-12, IV-18, II-3/4/5/6/7 — 630 cartões; restaurado completo a pedido do usuário (624, sem conteúdo exclusivo da ZP-19).
- [x] Cartões v2 (TD-24): tipos caso/desenho, esquema SVG, "Para lembrar" sempre no verso, Navio da memória no Guia. Piloto: NORMAM-302 (54 → 70 cartões, com casos, contrastes, esboços e mnemônicos).
- [x] Validar rascunhos mostra o título do conteúdo ao lado do item (0.8.1).
- [x] Lote 1 inteiro na v2 (11/12/2026): 755 cartões — casos práticos, contrastes, 17 esquemas para esboçar e mnemônicos; 46 cartões já validados ganharam dica/esquema sem mudar o texto.
- [x] Lote 2 (11/12/2026): PNA (354), COLREG/RIPEAM + NORMAM-202 cap. 11 (169), NORMAM-601 com IALA B (147) — 670 cartões v2.
- [x] Sessão: "Anterior" / "Cartões desta rodada" (rever, editar, suspender) e desfazer a última nota (0.9.0, TD-25). Cartões v2 aprovados em bloco a pedido do usuário (12/12/2026); próximos lotes já publicados aprovados.
- [x] Lotes 3 a 7 (12/12/2026): todos os resumos restantes na v2, publicados aprovados — 3.905 cartões v2 ativos no total; os 81 itens do plano têm cartões (itens secundários de resumos compartilhados distribuídos: II-8, I-5, I-6, III-14, IV-24, IV-25).
- [x] Usuário conferiu os cartões de IALA B contra as suas figuras e a definição de ferimento grave na NORMAM-302 (12/12/2026).
- [x] 0.9.1: "Treinar <item>" em Meus cartões (TD-26, F-08); filtro de item mostra o título.
- [x] Correções conferidas na fonte: numeração IALA B no Brasil (verde par, encarnado ímpar) e grupos CD/QT/QI do Código Internacional de Sinais (Pub. 102).

## E12 — banco de questões (15/12/2026)
- [x] 1.000 questões inéditas no repositório privado (258 → 1.000 em 15/12/2026), todas conferidas pelo Claude (tag `conferida-claude`, TD-31); nenhuma de prova anterior.
- [x] Cobertura (TD-35): ≥ 1 questão diferente por simulado quinzenal (21 simulados, 17/01 → 24/10/2027) para cada item, a partir da entrada do item no cronograma; meta agrupada 992, mais 8 extras.
- [x] Por matéria: Manobrabilidade 150 · Arte Naval 125 · Navegação em Águas Restritas 254 · Legislação 284 · Meteorologia/Oceanografia 55 · Comunicações 30 · Conhecimentos Gerais 102.
- [x] Correções após publicar: citações de capítulo não conferidas removidas; afirmativa do MacElrevey corrigida; frases sem apoio no resumo retiradas (Clark, Stopford, Publicações DHN); enunciado do Pimenta reescrito (antigo com `deletedAt`).
- Atenção: itens com resumo gerado por IA e não conferido com o livro (Hensen *Tug Use in Port*, Santos, PIANC 235/117, Ynoue, Bento, Bertram, Hensen & van der Laan, CIS) têm questões só de conceitos gerais; revisar no app quando aparecerem.

## E13 — índice de confiança (16/12/2026)
- [x] Spec: RF-14 e critérios E13; `ReviewLog.confidence?` e `Simulation.confidence?` (opcionais, sem migração).
- [x] `domain/confidence.ts` (quadrantes, nota limitada, calibração, ilusão/frágil) com testes; `npx vitest run` 102/102; build OK.
- [ ] Conferir no iPhone (430×932) e no computador: botões de confiança e atalhos 1–4.

## E14 — domínio em 3 dimensões (16/12/2026)
- [x] Spec RF-15 e critérios E14; `domain/dimensions.ts` puro com testes; `npx vitest run` 106/106; build OK.
- [ ] Conferir no iPhone e no computador a tela Domínio por item.

## E15 — calculadora de manobra (16/12/2026)
- [x] Spec RF-16; `domain/calc/calculators.ts` com testes dos exemplos dos livros; 113/113; build OK.
- [x] Desenhos conferidos em 430 px (Chromium): squat, entrada, águas rasas, giro, rebocadores, amarra, estabilidade.
- [ ] Conferir no iPhone (teclado decimal) e no computador.

## E16 — RIPEAM visual (16/12/2026)
- [x] Tabela `contents` (Dexie v6) + `tools/publish-contents.ts`; catálogo de 43 situações (Regras 23–30 e 34) publicado no repositório privado.
- [x] `domain/ripeam.ts` com testes de setores, busca e quiz; 116/116; build OK; desenhos conferidos em 430 px (Chromium).
- [ ] Conferir no iPhone: som do botão "ouvir" (exige toque) e leitura das luzes no modo escuro.

## E17 — identificar partes em desenhos (16/12/2026)
- [x] `domain/diagram.ts` (marcadores, nomes, cartões) com testes; 120/120; build OK.
- [x] 6 desenhos e 61 cartões publicados no repositório privado; frente e verso conferidos em 430 px (Chromium).
- [ ] Conferir no iPhone: legibilidade dos números e do "?" na frente do cartão.

## E18 — mapa de conhecimento (16/12/2026)
- [x] `domain/conceptmap.ts` (material por palavra-chave, camadas, lacunas, cartões de relação) com testes; 124/124; build OK.
- [x] Conceitos e 32 cartões de relação publicados no repositório privado; cobertura conferida (cada conceito com 10 a 130 cartões e 1 a 28 questões).
- [ ] Conferir no iPhone: arrastar o grafo e abrir o detalhe do conceito.

## E19 — blocos de teste e formatação (18/12/2026)
- [x] `domain/readingBlocks.ts` com testes; 128/128; build OK.
- [x] `tools/format_summary_html.py` aplicado: 647 seções de 72 resumos; texto conferido igual (0 diferenças), idempotente; incorporado ao conversor.
- [x] Conferido em 430 px e 1280 px (Chromium): NORMAM-311, PNA.
- [ ] Conferir no iPhone.

## E20 — desempenho por bloco e Biblioteca (26/12/2026)
- [x] `blockPerf`/`sumBlocks` em `domain/readingBlocks.ts` com testes; 131/131; build OK.
- [x] Conferido em 430 px e 1280 px (Chromium) com dados reais da NORMAM-311: modal, Leitura e testes, leitor.
- [ ] Conferir no iPhone.

## E21 — andamento do plano (29/12/2026)
- [x] `domain/planProgress.ts` com testes; 134/134; build OK.
- [x] Conferido em 430 px e 1280 px com dados reais: NORMAM-311 60% (33/33 seções, 62/332 cartões), "Adiantado 6 dias".
- [ ] Conferir no iPhone.
