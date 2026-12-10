# Critérios de aceite por etapa — StudyPilot

> Versão 1.0 · 10/12/2026 · Cada etapa só termina com testes automatizados verdes **e** checklist no iPhone aprovado.

## E0 — Esqueleto e PWA
- [ ] `npm run dev`, `npm test`, `npm run build` funcionam; CI (GitHub Actions) roda testes a cada push.
- [ ] Navegação inferior (iPhone) e lateral (desktop) com as 5 seções.
- [ ] Publicado no GitHub Pages com HTTPS; instalável no iPhone; abre em tela cheia com ícone.
- [ ] Funciona em modo avião após o primeiro acesso.

## E1 — Dados e backup
- [ ] Esquema Dexie v1 com todas as tabelas do MVP; validação Zod.
- [ ] Exportar → apagar banco → restaurar devolve registros idênticos (teste automatizado).
- [ ] Restaurar mostra prévia e exige confirmação; backup automático do estado atual antes.
- [ ] Arquivo inválido é recusado com mensagem clara, sem alterar dados.
- [ ] `navigator.storage.persist()` solicitado; lembrete de backup após 7 dias.

## E2 — Planilha → Biblioteca e Plano
- [ ] `tools/import_plan.py` gera pacote com 85 itens e 51 semanas, com relatório de conferência.
- [ ] Plano original guardado; plano ativo rebaseado para 04/01/2027 com 21 h/semana, mesma ordem e horas por item.
- [ ] Visões dia/semana/mês/lista; reprogramar não altera o original e mantém histórico.
- [ ] Painel de cobertura mostra itens com/sem material; importar não marca nada como estudado.

## E3 — Resumos
- [ ] `tools/import_summaries.py` converte os ~78 DOCX preservando negrito, ênfase, ★, listas, títulos e referências; relatório aponta falhas.
- [ ] Cada resumo mostra arquivo-fonte, data de extração e partes de ~15 min com marcador de leitura.
- [ ] Legível no iPhone sem zoom; nota pessoal e destaque persistem.

## E4 — Cartões e FSRS
- [ ] Criar/editar cartões P&R, cloze, V/F e número; fonte obrigatória.
- [ ] Fila de validação de rascunhos com ✓/✎/✕.
- [ ] FSRS calcula e persiste a próxima revisão (testes com casos de referência do `ts-fsrs`).
- [ ] Cartão novo repete na sessão até o 1º acerto; limite diário de novos respeitado.
- [ ] Sessões de 5/10/15/20 min e modo 1 minuto funcionam offline.

## E5 — Hoje e sessão guiada
- [ ] "Iniciar estudo de hoje" monta os 4 blocos dentro de 3 h (ou tempo escolhido), com cronômetro e pausa.
- [ ] Horas do dia/semana/mês e sequência de dias corretas (teste com sessões simuladas).
- [ ] Dia perdido: oferece Recuperar/Empurrar/Dividir sem alterar o plano original.

## E6 — iPhone e entrega do MVP
- [ ] Checklist em aparelho real: instalar, offline, fechar/reabrir, reiniciar, restaurar backup do computador.
- [ ] Playwright WebKit 430×932 cobre F-01 a F-06.
- [ ] README com execução local, publicação, backup e restauração.

## V2 (resumo)
- [ ] Provas 2006–2012 importadas com gabarito oficial e marcação de desatualizadas.
- [ ] Todo erro gera registro no caderno; "refazer erros" funciona.
- [ ] Legislação: cloze só com texto oficial cadastrado; versão pendente exige validação.
- [ ] Domínio em 5 níveis com explicação do porquê.

## V3 (resumo)
- [ ] Simulado cronometrado com navegação, marcação e correção por matéria/item; histórico comparativo.
