# Fluxos do usuário — StudyPilot

> Versão 1.0 · 10/12/2026

## F-01 Primeiro uso (computador)
1. Abre o site → cartão de boas-vindas na tela Hoje: (1) ligar a sincronização (ou restaurar um backup), (2) conferir início 04/01/2027 e horas por dia, (3) instalar no iPhone. *(Atualizado na E6: o conteúdo chega pela sincronização — TD-18.)*
2. A Biblioteca, o Plano, os resumos e os rascunhos aparecem após a primeira sincronização.

## F-02 Instalar no iPhone e levar os dados
1. No computador: **Exportar backup** → salvar no iCloud Drive.
2. No iPhone (Safari): abrir o site → Compartilhar → **Adicionar à Tela de Início**.
3. Abrir pelo ícone → **Restaurar backup** → escolher o arquivo no app Arquivos → prévia → confirmar.

## F-03 Estudo do dia (fluxo principal)
1. **Hoje** → "Iniciar estudo de hoje (3 h)".
2. **Bloco 1 – Revisão (20 min):** cartões vencidos intercalados; Errei/Difícil/Bom/Fácil.
3. **Bloco 2 – Conteúdo novo (90 min):** abre o resumo do item do dia na parte em que parou; a cada parte, perguntas de recuperação; ao fim, valida os cartões-rascunho daquela parte.
4. **Bloco 3 – Prática (40 min):** questões do item + cumulativas (V2; no MVP, cartões do item).
5. **Bloco 4 – Fechamento (30 min):** refazer erros de hoje ou inglês/SMCP.
6. Resumo final: tempo, acertos, cartões novos aprendidos, o que fica para amanhã. Pode pausar e retomar em qualquer bloco.

## F-04 Revisão rápida (1 minuto)
Ícone/atalho → 5 cartões vencidos → fim. Ideal para filas e intervalos.

## F-05 Validar rascunhos
Biblioteca → item → "Cartões para validar (n)" → para cada cartão: ✓ validar · ✎ editar · ✕ rejeitar. Só validados entram nas revisões.

## F-06 Criar cartão a partir do resumo
Selecionar trecho → "Criar cartão" → frente/verso sugeridos, fonte automática → salvar (já validado, pois foi criado pelo usuário).

## F-07 Dia perdido ou atraso
Ao abrir após falta, o app mostra: "X cartões vencidos; item do plano atrasado". Opções: **Recuperar hoje** (prioriza vencidos, reduz novos), **Empurrar item**, **Dividir**. O plano original nunca muda.

## F-08 Hora extra
Depois de concluir as 3 h: "Tem mais tempo?" → simulado curto · adiantar cartões novos do próximo item · legislação. Registrado como extra.

## F-09 Backup
Lembrete após 7 dias → um toque exporta. Restaurar sempre mostra prévia e faz backup automático do estado atual antes.

## F-10 Atualizar conteúdo (novo pacote)
Gerar novo pacote no computador (scripts `tools/`) → importar → o app mostra diferenças (novos resumos, cartões, alterações) → confirmar. Progresso preservado.

## F-12 Legislação (0.11.0)
Estudar → Legislação → escolher a norma → ler a árvore (capítulos recolhíveis) ou buscar → tocar num dispositivo → **Criar cartão de lacuna** → tocar nas palavras a esconder → Salvar. Em qualquer tela de Legislação: **Treino rápido** → escolher Números, Qual artigo? ou Misto → 10 perguntas com correção na hora; erros entram no caderno.

## F-13 Revisão inteligente e domínio (0.12.0)
Estudar → Revisão inteligente → escolher o tempo → responder cartões (cada um mostra o motivo de estar na fila). Progresso → Domínio por item → ver os níveis por matéria → tocar num item → ver o porquê e o que falta → "Treinar este item".

## F-14 Simulado (0.13.0)
Estudar → Simulados → ver prontidão por matéria → Prova completa (ou Personalizado) → responder com a grade e "marcar para revisar" → Entregar → nota 0–70, linha de 35, por matéria/item → revisar questões com comentário → erros no caderno. Questões → aprovar rascunhos do banco por item.

## F-11 Alteração normativa (V2)
Nova versão de dispositivo importada → fica **pendente** → usuário compara anterior × atual → valida → cartões/questões afetados recebem aviso para revisão.


## F-07 — Rever a rodada e desfazer a última nota (TD-25)

1. Na sessão, depois de responder, toque em **Anterior** (no computador: Backspace).
2. A lista "Cartões desta rodada" abre com o último cartão aberto: frente, verso, dica e a nota dada.
3. **Desfazer nota** volta o cartão para a frente da fila, no estado de antes; o placar também volta.
4. Editar e Suspender funcionam em qualquer cartão da lista. No fim da sessão, o botão "Cartões desta rodada" mostra a mesma lista.


## F-08 Treinar um item (0.9.1)
Meus cartões → filtrar por item (lista mostra código e título) → botão **Treinar <item>** → sessão com até 30 cartões aprovados do item, embaralhados, independente do limite diário de novos. As notas entram no FSRS normalmente.

## F-09 Caderno de erros (0.10.0)
Estudar → Caderno de erros → abas Abertos/Recorrentes/Resolvidos → tocar num erro mostra a pergunta, sua resposta (se digitou), a correta e o campo "Por que errei?" → Salvar nota. Botões: Refazer erros de hoje / da semana / recorrentes, e Refazer agora num cartão.
