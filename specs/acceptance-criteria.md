# Critérios de aceite por etapa — StudyPilot

> Versão 1.0 · 10/12/2026 · Cada etapa só termina com testes automatizados verdes **e** checklist no iPhone aprovado.

## E0 — Esqueleto e PWA
- [x] `npm run dev`, `npm test`, `npm run build` funcionam; CI (GitHub Actions) roda testes a cada push.
- [x] Navegação inferior (iPhone) e lateral (desktop) com as 5 seções.
- [x] Publicado no GitHub Pages com HTTPS; instalável no iPhone; abre em tela cheia com ícone.
- [x] Funciona em modo avião após o primeiro acesso.

## E1 — Dados e backup
- [x] Esquema Dexie v1 com todas as tabelas do MVP; validação Zod.
- [x] Exportar → apagar banco → restaurar devolve registros idênticos (teste automatizado).
- [x] Restaurar mostra prévia e exige confirmação; backup automático do estado atual antes.
- [x] Arquivo inválido é recusado com mensagem clara, sem alterar dados.
- [x] `navigator.storage.persist()` solicitado; lembrete de backup após 7 dias.

## E1.5 — Sincronização entre aparelhos
- [x] Alteração feita num aparelho aparece no outro após sincronizar (teste com dois bancos e GitHub simulado).
- [x] Edições simultâneas nos dois aparelhos convergem; conflito no mesmo registro: vale a mais recente.
- [x] Um único commit por rodada; repete quando outro aparelho gravou antes.
- [x] Restaurar backup com sincronização ligada substitui o GitHub e os outros aparelhos adotam (sem ressuscitar registros).
- [x] Chave não aparece em backup nem nos arquivos enviados; repositório público é recusado.
- [x] Migração Dexie v1 → v2 preserva dados.
- [x] Conferido no iPhone e no computador com o repositório `studypilot-dados`.

## E2 — Planilha → Biblioteca e Plano
- [x] `tools/extract_plan.py` + `tools/publish-plan.ts` leem a planilha (85 itens, 51 semanas), validam com Zod e gravam no repositório privado de dados, com relatório de conferência; nenhum passo de importação no app.
- [x] Reimportar não sobrescreve o que o usuário editou no app (só acrescenta/atualiza o que ainda está como veio da planilha) e relata as diferenças.
- [x] O app confere cada registro recebido pela sincronização; formato inválido → nada é alterado e aparece aviso.
- [x] Plano original guardado intacto; plano ativo a partir de 04/01/2027 com 12 h/semana de conteúdo novo (dos 21 h), mesma ordem e horas por item; depois do conteúdo, fase de questões/simulados e revisão final.
- [x] Biblioteca: renomear/editar item (referência, capítulos, prioridade, observações), incluir item novo, arquivar e restaurar; cobertura (com/sem resumo, a obter); importar não marca nada como estudado.
- [x] Plano: semanas e lista; status por item; mudar horas; subir/descer e mover para outra semana; reprogramar a partir de hoje; histórico de mudanças; comparação original × atual.

## E3 — Resumos e PDFs originais
- [x] 73 resumos revisados convertidos (869 seções, 78 imagens), gravados no repositório privado sem passo do usuário; DOCX antigos não citados na planilha ficam de fora (relatório).
- [x] Cores, negrito, realces, listas, tabelas, caixas, imagens e ★ preservados; HTML sanitizado.
- [x] Leitor: sumário, progresso, busca no resumo e em todos os resumos, destaque por seleção, notas, marcar seção como lida; tudo sincroniza.
- [x] Biblioteca e Plano: "Ler resumo" com progresso.
- [x] PC: conectar a pasta do projeto e abrir o PDF original numa aba; iPhone: aviso "disponível no computador"; nenhum PDF sai do PC.
- [x] Usuário: conferir leitura no iPhone e abrir um PDF no PC.

## E4 — Cartões e FSRS
- [x] Criar/editar cartões P&R, cloze, V/F e número; fonte obrigatória.
- [x] Fila de validação de rascunhos com ✓/✎/✕.
- [x] FSRS calcula e persiste a próxima revisão (testes com casos de referência do `ts-fsrs`).
- [x] Cartão novo repete na sessão até o 1º acerto; limite diário de novos respeitado.
- [x] Sessões de 5/10/15/20 min e modo 1 minuto funcionam offline.
- [x] Rascunhos gerados dos resumos chegam pela sincronização (sem passo do usuário); reimportação preserva o que foi validado/editado/rejeitado.
- [x] Criar cartão a partir de um destaque no leitor; "Testar esta seção" com os cartões da seção.
- [x] Botão "Revisão de 1 minuto" da tela Hoje funciona.

## E5 — Hoje e sessão guiada
- [x] "Iniciar estudo de hoje" monta os 4 blocos dentro de 3 h (ou tempo escolhido), com cronômetro e pausa.
- [x] Horas do dia/semana/mês e sequência de dias corretas (teste com sessões simuladas).
- [x] Dia perdido: oferece Recuperar/Empurrar/Dividir sem alterar o plano original.

## E6 — iPhone e entrega do MVP
- [x] Checklist em aparelho real (`docs/IPHONE_CHECKLIST.md`): instalar, offline, fechar/reabrir, reiniciar, restaurar backup do computador.
- [x] Playwright WebKit 430×932 cobre F-01 a F-06 (roda no CI antes de publicar; local com Chrome).
- [x] README com execução local, publicação, backup e restauração.
- [x] Endurecimento iPhone: sem zoom ao tocar em campos (16 px), toque sem atraso, barras fixas sem sobreposição, boas-vindas e guia rápido no app.

## V2 (resumo)
- [~] ~~Provas 2006–2012 importadas~~ — cancelado pelo usuário (12/12/2026); substituído por banco de questões inéditas validadas.
- [x] Todo erro gera registro no caderno; "refazer erros" funciona (cartões; questões quando existirem).
- [x] Legislação: cloze só com texto oficial cadastrado; versão pendente exige validação. (0.11.0: lacuna só a partir das palavras do dispositivo; reimportação diferente não altera o texto até "Validar nova versão".)
- [x] Domínio em 5 níveis com explicação do porquê. (0.12.0: Progresso → Domínio por item; limites em Ajustes.)
- [x] Revisão inteligente: fila vencidos → erros recorrentes → baixo domínio → próximos do plano → antigo, intercalada por matéria, com motivo no cartão. (0.12.0)

## V3 (resumo)
- [x] Simulado cronometrado com navegação, marcação e correção por matéria/item; histórico comparativo. (0.13.0)

## E13 — Índice de confiança
- [ ] Cartão: 4 botões de confiança antes de virar; atalhos 1–4; nota limitada (Chutei → Difícil, Dúvida → Bom) com aviso.
- [ ] Treino de questões: correção só depois de informar a confiança; mostra o quadrante.
- [ ] Simulado: confiança opcional por questão; resultado com quadrantes.
- [ ] Caderno de erros: "errou com certeza" marcado, aba própria e refazer.
- [ ] Revisão inteligente com faixas "ilusão de domínio" e "acerto frágil".
- [ ] Domínio por item não conta acerto chutado.
- [ ] Progresso → Confiança × resultado (quadrantes, calibração por nível e por matéria).
- [ ] Respostas antigas sem confiança não quebram nada (sincronização e backup inclusos).

## E14 — Domínio em 3 dimensões
- [ ] Domínio por item mostra M · R · Rl com cor por estado e contagem de itens "aprendidos de verdade".
- [ ] Filtros: aprendidos, e itens a melhorar em cada dimensão.
- [ ] Detalhe do item: estado, porquê e o que falta em cada dimensão, com atalhos de treino.
- [ ] "Dominado" não aparece se resolver ou relacionar (com material) não estiver ok.
- [ ] Chute e evidência antiga (> 45 dias) não sustentam "ok".

## E15 — Calculadora de manobra
- [ ] 7 calculadoras com passo a passo e desenho; exemplos dos livros conferem (Nayak 20,94 m; japonesa Δ 335.000 t → 241 t).
- [ ] Treinar: sorteio, resposta digitada com vírgula ou ponto, conferência com tolerância.
- [ ] Fonte mostrada pelo nome da obra; nenhuma fórmula fora dos resumos.

## E16 — RIPEAM visual
- [ ] Consultar por situação, "O que vejo?" (noite e dia) e Quiz com confiança.
- [ ] Desenho correto por setor: de frente mastro(s) + verde + encarnada; por BE só verde; por ré só alcançado (+ reboque); circulares de todos os lados.
- [ ] Apito com botão "ouvir"; quiz de apito sem distrator com o mesmo sinal e lista "mesmo sinal" na correção.
- [ ] Nenhuma situação/regra/explicação no repositório público.

## E17 — Identificar partes em desenhos
- [ ] 6 desenhos próprios e 61 cartões; frente sem nomes, só o "?"; verso com o nome.
- [ ] Treinar o desenho abre sessão só com os seus cartões; cartões entram na revisão diária e no domínio.
- [ ] SVG sanitizado; nenhum desenho no repositório público.

## E18 — Mapa de conhecimento
- [ ] 26 conceitos e 32 dependências; estado pelos cartões/questões dos itens com as palavras-chave.
- [ ] "Comece por aqui" aponta a base fraca antes do resto; grafo navegável no iPhone (arrastar) e no computador.
- [ ] Cartões de relação entram na revisão e na dimensão Relacionar.

## E19 — Blocos de teste e formatação dos resumos
- [ ] NORMAM-311: 33 seções em 12 blocos (médio); cada bloco com ~24+ cartões.
- [ ] Pular o teste de um bloco soma os cartões no botão laranja e no teste final.
- [ ] Listas com recuo correto e subtítulos destacados no iPhone e no computador; texto idêntico ao anterior.

## E20 — Desempenho por bloco e Biblioteca
- [ ] Estado do bloco pela última tentativa; média ao lado.
- [ ] Leitura e testes: matéria → bibliografia → resumo → blocos; atalho do modal abre na bibliografia certa.
- [ ] Modal da bibliografia cabe na tela do computador; voltar do resumo reabre o item na Biblioteca.

## E21 — Andamento do plano
- [ ] NORMAM-311 lida (33/33) e com cartões em andamento aparece como item atual "60%", com "Fazer os cartões".
- [ ] Antes de 04/01/2027 o plano mostra "Adiantado N dias" pelo que já foi feito.
- [ ] Item conclui sozinho com resumo lido e ≥ 90% dos cartões; o próximo item vira o atual.
