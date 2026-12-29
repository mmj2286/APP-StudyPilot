# Requisitos funcionais — StudyPilot

> Versão 1.0 · 10/12/2026 · Derivado da Especificação do Produto v1.0, com as decisões da Fase 0.
> Convenção: **[MVP] / [V2] / [V3]**. Cada RF tem critérios de aceite em `acceptance-criteria.md`.

## RF-01 Hoje (dashboard) [MVP]
- Mostra: semana e dia do plano, **próxima ação**, botão **Iniciar estudo de hoje**, tempo previsto × feito no dia, cartões vencidos, item do dia, horas da semana/mês, sequência de dias estudados.
- Mostra até **3 alertas** ("12 cartões de IV-4 atrasados", "backup há 9 dias").
- Ao tocar em Iniciar: abre a **sessão guiada** com os 4 blocos do dia (ver `learning-methods.md` §5), dimensionada para 3 h (ou o tempo escolhido: 30 min, 1 h, 2 h, 3 h, + extra).
- Modo **1 minuto**: 5 cartões vencidos com um toque.

## RF-02 Planejamento [MVP]
- Importa o **Cronograma** da planilha (51 semanas, itens com horas) e guarda como **plano original imutável**.
- Gera o **plano ativo**: cópia rebaseada para **04/01/2027**, capacidade **21 h/semana**, preservando ordem e horas por item; distribuição diária sugerida (configurável: dias da semana e horas/dia).
- Visões: dia, semana, mês, lista; status (não iniciado, em andamento, concluído, revisão necessária, reprogramado); registro de tempo efetivo; reprogramação manual (gera histórico, não apaga).
- Atividade atrasada é sinalizada; o usuário escolhe: empurrar, dividir, pular ou manter.

### RF-02a Edição do plano (decisão do usuário, 10/12/2026)
- A planilha entra uma vez (pelas ferramentas, direto no repositório privado); depois o app é a referência.
- Plano ativo = lista ordenada de itens com horas; as datas são calculadas (12 h/semana de conteúdo, ajustável). Reordenar, mover para outra semana ou mudar horas recalcula as datas seguintes.
- "Reprogramar a partir de hoje": itens concluídos ficam onde estão; os demais são redistribuídos a partir da data escolhida. Cada mudança entra no histórico do plano.

## RF-03 Biblioteca [MVP]
- Importa a aba **Mapeamento** (85 itens): matéria, código do item, referência, capítulos cobrados, arquivo do livro, resumo.
- Hierarquia: Matéria → Item → Capítulo/Seção → Assunto.
- Painel de cobertura: itens com resumo, com cartões validados, com questões, nível de domínio; itens "sem material" ou "precisa atualizar".
- Importar/abrir arquivo **não** muda o status de estudo.
- Editar no app: referência, autor/edição, capítulos cobrados, prioridade, observações e situação do material; incluir item; arquivar/restaurar (exclusão lógica).

## RF-04 Resumos [MVP]
- Lê os resumos convertidos (Markdown derivado do DOCX, com fonte e data de extração).
- Leitura por **partes de ~15 min** com marcador de onde parou; ao fim de cada parte, **3–5 perguntas de recuperação** (cartões daquela seção).
- Destacar trecho → **criar cartão** (frente/verso pré-preenchidos, fonte automática).
- Notas pessoais; nunca sobrescreve o texto derivado (edições do usuário ficam em camada própria).

- **Continuar de onde parou (0.14.0; entre aparelhos desde 0.14.1):** o leitor guarda, neste aparelho e na sincronização, a seção que está no topo da tela e quanto dela já foi lida. Ao reabrir o resumo, volta exatamente a esse ponto e mostra o aviso "Continuando onde você parou", com o botão "Ir ao início". O botão "Continuar" leva ao ponto salvo; sem ponto salvo, leva à primeira seção não lida. Ao trocar de aparelho, vale o ponto mais recente; se ele chegar depois de abrir o resumo, aparece "No outro aparelho você parou em …" com o botão "Ir para lá".

## RF-05 Flashcards [MVP: P&R, cloze, V/F, números · V2: associação, sequência, imagem com oclusão]
- Campos: frente, verso, tipo, item/assunto, **fonte**, dica mnemônica (exibida após erro), tags, origem (usuário/gerado/importado), validação (rascunho/validado/rejeitado).
- Fila de **validação de rascunhos** (aprovar, editar, rejeitar) com atalhos de um toque.
- Sessão: mostra frente → usuário tenta lembrar (opcional: digitar) → vira → nota Errei/Difícil/Bom/Fácil → FSRS agenda.
- Critério de 1ª sessão: cartão novo repete na mesma sessão até um acerto (reaprendizagem sucessiva).
- Limite diário de **cartões novos** (padrão 20) e teto de tempo de revisão compatível com o bloco do dia.
- Filtros por matéria, item, dificuldade, origem; sessões de 5/10/15/20 min.

## RF-06 Questões [V2]
- ~~Importa as provas oficiais 2006–2012~~ — **cancelado pelo usuário em 12/12/2026** (não quer questões de provas anteriores; as provas servem só de referência de formato). Origem das questões: **inéditas** escritas no estilo das provas (origem "gerado", rascunho até validar) e **geradas dos cartões** aprovados na hora do simulado.
- Entrega 0.13.0 (TD-30): banco `questions` com 5 opções (a–e), tipo (opção única, afirmativas I–V, verdadeiro/falso em sequência, caso, inglês), pontos, gabarito comentado e fonte; tela Questões para aprovar/rejeitar/editar rascunhos por item.
- Tipos: múltipla escolha, V/F, resposta curta, associação, lacunas, discursiva (autoavaliação).
- Após responder: resultado, gabarito, explicação, **fonte**, item relacionado; marca "desatualizada" quando a norma mudou.
- Listas: erradas, por item, cumulativas intercaladas.

## RF-07 Legislação [V2]
- Normas e dispositivos (Art., §, inciso, alínea, item) extraídos dos PDFs oficiais, com versão.
- Exercícios: cloze no texto oficial, "qual dispositivo trata de…?", números (prazos, percentuais, limites), comparação, árvore da norma.
- Controle de alteração: nova versão fica **pendente** até o usuário validar; cartões e questões afetados recebem aviso.
- Entrega 0.11.0 (TD-28): Lei 9.537 (LESTA, compilada), Lei 14.813, Decreto 2.596 (RLESTA), Lei 2.180, Lei 9.432, Decreto 2.256 (REB), Lei 12.815, Leis 7.642 e 7.652, LC 97, Decreto 12.481 e NORMAM-311 (capítulos 1–5).
  - Texto vigente extraído no computador (`tools/norm_text.py`: descarta o texto tachado dos compilados do Planalto) e estruturado por `tools/import_norms.py`; publicado só no repositório privado de dados (`tools/publish-norms.ts`).
  - Tela Legislação: normas por item, com busca no texto, árvore recolhível por capítulo, notas de redação ("Redação dada…", "Incluído…") e dispositivos revogados marcados.
  - Cartão de lacuna: o usuário toca nas palavras do texto oficial que quer esconder; o cartão guarda o dispositivo de origem (`provisionId`) e entra no FSRS.
  - Treino rápido (10 perguntas, gerado na hora): **Números** (prazo, quantidade, percentual ou limite escondido; aceita algarismo ou por extenso) e **Qual artigo?** (trecho do texto + 4 opções da mesma norma). Erros vão para o caderno de erros.
  - Reimportação com texto diferente: a norma fica "nova versão pendente"; o usuário vê anterior × nova por dispositivo e toca em **Validar nova versão**; só então o texto muda. Cartões de lacuna de dispositivos alterados mostram aviso "texto da norma mudou".

## RF-08 Simulados [V3]
- Montagem por matérias/itens, quantidade, dificuldade, só vigentes/oficiais, tempo; tela dedicada com marcação para revisão; correção com nota, tempo, desempenho por matéria/item e comparação com anteriores.
- Entrega 0.13.0 (TD-30), formato de referência das provas PSCPP 2008/2011/2012 (editais: objetiva, 5 opções, 0–70 pontos, eliminado abaixo de 35, 4 h):
  - **Prova completa**: 60 questões, 4 h, nota em escala 0–70, distribuídas entre as matérias na proporção dos itens do edital. **Personalizado**: matérias, quantidade (10–100) e tempo.
  - Sem repetição (0.13.4): primeiro as questões nunca usadas em simulado; esgotadas, as usadas menos vezes e há mais tempo, com as alternativas reordenadas.
  - Só questões aprovadas do banco (0.13.2): estilo da banca — enunciado com contexto e bibliografia (autor, obra, edição ou norma); nada de enunciado de uma linha (isso é para os cartões). Faltando questões, o simulado sai menor, com tempo proporcional.
  - Interface: nunca mostrar código romano da matéria nem código do item; usar nome da matéria e título do item (0.13.2). Resumos e simulados são usados no computador; cartões, no iPhone.
  - No computador, cada questão cabe na tela sem rolar (enunciado à esquerda, opções à direita); escolha de matérias mostra o nome de cada uma (0.13.1).
  - Liberado sempre; a tela inicial mostra a prontidão por matéria (% dos itens em "Em consolidação" ou "Dominado").
  - Durante a prova: cronômetro, grade de navegação, marcar para revisar, trocar resposta; o tempo esgotado entrega a prova. A prova em andamento fica salva (pode fechar e voltar).
  - Correção: pontos e nota 0–70, linha de 35, acertos por matéria e por item, tempo, revisão de cada questão com gabarito comentado e fonte; histórico com as notas anteriores.
  - Erros entram no caderno de erros; questão do banco pode ser refeita do caderno.

## RF-09 Caderno de erros [V2]
- Registro automático de todo erro (cartão ou questão) com resposta dada, correta, fonte e contagem; nota pessoal; sessão "refazer erros de hoje/da semana".
- Entregue para cartões (0.10.0, TD-27): o caderno é derivado do histórico de respostas ("Errei"); um erro se resolve com Bom/Fácil em 2 dias diferentes depois do último erro; recorrente = 2+ erros e ainda aberto. Abas Abertos/Recorrentes/Resolvidos; refazer hoje, semana e recorrentes (até 40 por rodada); nota "Por que errei?" por cartão.

## RF-10 Revisão inteligente [V2]
- Fila única priorizada: vencidos → erros recorrentes → itens de baixo domínio → itens do plano próximos → conteúdo antigo.
- Entrega 0.12.0 (TD-29), sessão `?modo=inteligente` (Estudar → Revisão inteligente e bloco de revisão da sessão guiada):
  1. **Vencidos**: cartões com revisão marcada até agora, do mais atrasado ao mais recente.
  2. **Erros recorrentes**: cartões com 2+ erros ainda abertos no caderno, mesmo que não vençam hoje.
  3. **Baixo domínio**: cartões já vistos de itens no nível "Revisado" (abaixo de "Em consolidação"), dos menos lembrados para os mais.
  4. **Próximos do plano**: cartões novos na ordem do plano (respeitando o limite diário) e cartões já vistos dos próximos 3 itens não concluídos.
  5. **Conteúdo antigo**: cartões não revisados há 21+ dias, dos menos lembrados (retenção FSRS estimada) para os mais.
  - Cada faixa é intercalada por matéria; cada cartão aparece uma vez (na primeira faixa em que entrar); o cartão mostra o motivo ("vencido", "erro recorrente"…); a sessão termina pelo tempo escolhido.

## RF-11 Progresso [V2 – básico no MVP]
- MVP: horas por dia/semana, sequência, cartões revisados, retenção real (acertos/revisões maduras).
- V2: domínio por item (5 níveis, com explicação), evolução 7/30 dias, taxa de acerto por matéria, erros recorrentes.
- Domínio por item, entregue 0.12.0 (TD-29) em Progresso → Domínio por item. Usa os cartões do item (aprovados, não suspensos) e as respostas a eles; acerto = qualquer nota exceto "Errei"; conta as últimas 20 respostas.
  - **Não iniciado**: nenhum estudo registrado nem cartão respondido.
  - **Estudado**: item concluído/em andamento no plano, sessão de estudo do item ou seção de resumo lida, mas nenhum cartão respondido.
  - **Revisado**: já respondeu cartões do item, sem atingir "Em consolidação".
  - **Em consolidação**: acerto ≥ 70% em respostas de ≥ 2 dias diferentes.
  - **Dominado**: acerto ≥ 85% em ≥ 10 respostas, de ≥ 3 dias, com ≥ 7 dias entre a primeira e a última; retenção FSRS média estimada hoje ≥ 85% nos cartões já vistos; nenhum erro recorrente aberto no item.
  - O nível é recalculado sempre (pode cair). A tela mostra o porquê do nível e o que falta para o próximo. Os limites ficam em Ajustes → Critérios de domínio.

## RF-13 Sincronização entre aparelhos [MVP — E1.5]
- Opcional, em Ajustes → Sincronização: usuário, repositório privado e chave de acesso; "Testar e ativar" recusa repositório público ou chave sem permissão.
- Mesmo ambiente no celular e no computador: configurações, plano, cartões, revisões, notas e sessões; envio automático 5 s após alterações e ao abrir/voltar ao app; botão "Sincronizar agora"; mostra última sincronização e erro em português.
- Conflito no mesmo registro: vale a alteração mais recente. Restaurar backup com sincronização ligada substitui os dados dos outros aparelhos (com aviso e cópia automática).
- A chave fica só no aparelho (mascarada na tela), fora de backups e do GitHub.

## RF-12 Backup e configurações [MVP]
- Exportar tudo em JSON (com data); importar com validação, prévia do que será substituído e confirmação; backup automático antes de restaurar/migrar.
- Importar **pacote de conteúdo** (gerado pelos scripts `tools/`), mesclando sem apagar o progresso.
- Lembrete de backup (padrão: 7 dias). Exportação CSV de revisões e tentativas.
- Configurações: horas/dia, dias de estudo, retenção desejada (0,85–0,95), limite de cartões novos.

## RF-14 Índice de confiança [V3 — E13]
- Antes de ver a resposta, o usuário informa a confiança: **Chutei · Tenho dúvida · Razoavelmente seguro · Certeza** (1–4).
  - Cartões: os 4 botões de confiança substituem "Mostrar resposta" (no V/F, depois de marcar V ou F). Atalhos 1–4 no computador.
  - Treino de questões: escolher a opção → informar a confiança → só então aparece a correção.
  - Simulado: confiança opcional em cada questão (sem travar a prova); a correção mostra o quadrante de cada questão.
  - Treino de legislação fica fora nesta etapa.
- Quadrantes (confiança alta = Razoavelmente seguro ou Certeza):
  - **Domínio**: acertou com confiança alta.
  - **Acerto frágil**: acertou com Chutei/Tenho dúvida.
  - **Lacuna conhecida**: errou com Chutei/Tenho dúvida.
  - **Ilusão de domínio**: errou com confiança alta (prioridade máxima).
- Efeitos:
  - Cartão: com "Chutei", a nota máxima registrada é Difícil; com "Tenho dúvida", Bom. O cartão volta mais cedo. A tela avisa quando a nota é limitada.
  - Domínio por item: acerto com "Chutei" não conta como acerto.
  - Caderno de erros: erro cometido com confiança alta é marcado "errou com certeza", tem aba própria e é refeito primeiro.
  - Revisão inteligente: duas faixas novas — **ilusão de domínio** (logo após os vencidos) e **acerto frágil** (após os recorrentes: último acerto com Chutei/Dúvida nos últimos 14 dias).
- Progresso → **Confiança × resultado**: quadrantes dos últimos 60 dias, acerto real por nível de confiança (calibração) e por matéria, com atalhos para revisar ilusões e acertos frágeis.
- Respostas antigas, sem confiança, continuam valendo e ficam fora da calibração.

## RF-15 Domínio em 3 dimensões [V3 — E14]
- Pergunta que a tela responde: **"O que eu realmente aprendi e ainda consigo lembrar?"** Ler o resumo não conta como domínio.
- Por item, três dimensões (a dimensão "explicar" foi descartada pelo usuário):
  - **Memorizar** — cartões do item: reaproveita o nível do domínio por item (RF-11: acerto, dias, intervalo, retenção FSRS, erros recorrentes).
  - **Resolver** — questões do banco e dos simulados do item: últimas 10 respostas; ok com ≥ 80% de acerto, ≥ 5 respostas, em ≥ 2 dias e a última há ≤ 45 dias; fraco abaixo de 60%.
  - **Relacionar** — cartões de caso ou marcados "contraste"/"caso"/"relação" e questões de caso: mesmos critérios, com ≥ 3 respostas. O mapa de conhecimento (E18) acrescentará material.
- Estados: sem material · não testado · fraco · parcial · ok. Acerto chutado não conta (RF-14); evidência com mais de 45 dias vira "parcial" até ser refeita.
- **Aprendido de verdade** = toda dimensão com material está ok. **Dominado** (RF-11) passa a exigir também resolver e relacionar ok quando houver material; senão fica "Em consolidação" e a tela diz o que falta.
- Cada dimensão tem atalho de treino: questões do item (nunca respondidas → erradas/chutadas → mais antigas), casos e contrastes, questões de caso.

## RF-16 Calculadora de manobra e estabilidade [V3 — E15]
- Estudar → Calculadora de manobra: 7 calculadoras, cada uma com campos, resultado, veredito, **passo a passo** (fórmula → números → resultado), **desenho** que muda com os valores e "para lembrar".
  - Squat (Barrass: Cb·V²/100, dobro em canal) e UKC em movimento — MacElrevey, Nayak.
  - Profundidade mínima de entrada (calado + afundamento 0,1–0,2% LOA + squat + erro da carta + UKC 10–20%) — Nayak.
  - Águas rasas e canais: h/T, Fnh = V/√(gh) com regimes, bloqueio m = A_M/(b·h) e sobrevelocidade 1/(1−m) — MacElrevey, Larsson & Raven.
  - Curva de giro: avanço e diâmetro tático em L frente aos critérios da IMO (≤ 4,5 L; ≤ 5 L), raio R = V/ψ̇ — MSC/Circ.1053.
  - Tração de rebocadores: fórmulas japonesas, 80% do BP aplicável (−20% no costado; ≈ 50% convencional puxando a ré), estimativa 0,075·DWT^0,6 — Fragoso & Cajaty, Nayak.
  - Parar o navio com a amarra: F = 13,5·D·V²/L frente à carga de trabalho (1/4 da ruptura), peso 0,0216·d² — Fonseca.
  - Estabilidade, trim e banda: GM = KM − KG, MR = Δ·GZ, τ = Ta − Tf, Tm, SK = FK·(B/2)·sen φ — Hensen & van der Laan, MSC/Circ.1053, PIANC 121.
- Modo **Treinar**: valores sorteados, o usuário faz a conta e digita; a conferência aceita pequena tolerância e só então mostra o passo a passo e o desenho.
- Só fórmulas que constam nos resumos; a fonte aparece pelo nome da obra. Conversões de unidade são identificadas como tal.
- Fora desta etapa: forças de vento e corrente (Fragoso & Cajaty/OCIMF) — o resumo não traz as unidades da velocidade.

## RF-17 RIPEAM visual [V3 — E16]
- Estudar → RIPEAM visual, com três abas:
  - **Consultar**: busca por situação (palavras, sem acento obrigatório) em título, regra, palavras-chave e explicação; lista com miniatura das luzes.
  - **O que vejo?**: busca visual — à noite, montar a coluna de luzes circulares de cima para baixo e dizer se vê luzes de bordo e de mastro; de dia, montar as marcas.
  - **Quiz**: luzes vistas de um lado (de frente, BE, BB, por ré), marcas de dia ou apito; 4 alternativas sem distrator idêntico ao que se vê; confiança antes de conferir (RF-14); ordem: nunca vistas → erradas/chutadas → mais antigas. Respostas gravadas como `rip:<id>` (`stateBefore: 'ripeam'`).
- Detalhe da situação: desenho noturno por aspecto (setores da Regra 21), desenho diurno, apitos com botão "ouvir" (• 1 s, — 4 s), explicação, "para lembrar" e a fonte.
- Conteúdo (situações, regras, explicações, mnemônicos) só no repositório privado, na tabela `contents` (tipo `ripeam`); o app traz só o motor e os desenhos.

## RF-18 Identificação de partes em desenhos [V3 — E17]
- Estudar → Identificar partes em desenhos: desenhos **originais** (SVG próprio, fora de escala) com partes numeradas — casco de perfil, seção mestra, âncora tipo almirantado, aparelho de fundear, popa (leme e hélice) e marca de borda-livre.
- Tela do desenho: números sobre o desenho; lista "toque para ver" (nome, explicação, como lembrar); "Mostrar nomes"; "Treinar" abre uma sessão com os cartões do desenho.
- Cada parte é um cartão `image_occlusion` (FSRS, confiança, domínio, caderno de erros): frente = desenho com só um "?" na parte pedida; verso = nome, explicação e mnemônico, com o número revelado. `mediaId = <id do desenho>#<parte>`.
- Desenhos, nomes e explicações só no repositório privado (`contents`, tipo `diagrama`); o SVG passa pelo sanitizador.

## RF-19 Mapa de conhecimento [V3 — E18]
- Progresso → Mapa de conhecimento: matéria → item (capítulo) → conceito, com dependências ("depende de" / "é base para") e o porquê de cada uma.
- Estado de cada conceito (ok · parcial · fraco · não testado · sem material) pelas respostas a cartões e questões **dos itens do conceito que tratam dele** (palavras-chave) e aos cartões de relação do mapa; mesmos critérios de RF-15 (janela 20, ≥ 5 respostas, ≥ 80%, 2 dias, ≤ 45 dias; chute não conta).
- Abas: **Comece por aqui** (1. reforce a base: fracos/não testados que sustentam outros; atenção: conceito em andamento com pré-requisito fraco; 2. pronto para avançar), **Por matéria** e **Dependências** (grafo em camadas, base à esquerda).
- Detalhe do conceito: resumo, estado e o que falta, pré-requisitos com o porquê, dependentes, itens onde aparece, "Treinar cartões" e "Resolver questões" do conceito (nunca vistos → errados/chutados → antigos).
- Cada dependência vira um cartão de relação ("como A ajuda a entender B?", tag `relacao`), que alimenta a dimensão Relacionar (RF-15).
- Conceitos, dependências e textos só no repositório privado (`contents`, tipo `conceito`).

## RF-20 Blocos de teste da leitura e formatação dos resumos [V3 — E19]
- O teste logo após a leitura deixa de ser por seção: seções seguidas são agrupadas em **blocos** até juntar ~24 cartões (curto ~12 · médio ~24 · longo ~40, escolha em "Como estudar este resumo"); começo de capítulo fecha o bloco se ele já tem metade do alvo; último bloco pequeno junta-se ao anterior.
- No fim de cada bloco: "Testar o bloco N" e, se houver, "Somar os X de blocos anteriores ainda não testados".
- **Pendentes** = cartões de seções marcadas como lidas que não foram respondidos depois da leitura (teste do bloco ou revisão do dia). Botão laranja na barra do leitor e "Teste final" no fim do resumo, em rodadas de até 50.
- Sumário mostra onde começa cada bloco e quantos cartões tem; a barra mostra quantos blocos o resumo tem.
- Formatação: marcadores digitados ("• ", "- ") viram listas reais; item terminado em ":" recebe os seguintes como sublista; subtítulos sublinhados viram títulos; marcadores e recuos com estilo próprio no celular e no computador. Texto e seções não mudam (leituras e destaques continuam valendo).

## RF-21 Desempenho por bloco, resumo e matéria + Biblioteca [V3 — E20]
- Cada bloco de teste tem estado pela **última tentativa** (sessão que respondeu ≥ 30% dos cartões do bloco, até 5; vale a 1ª resposta de cada cartão; chute não conta): não testado · fraco (< 60%) · regular · ok (≥ 80%) · refazer (última há mais de 30 dias). A média de todas as tentativas e a anterior aparecem como informação.
- No leitor: placar dos blocos na barra, estado e último resultado no fim de cada bloco ("Refazer" quando fraco/refazer) e no Sumário.
- Progresso → **Leitura e testes**: matéria → bibliografia → resumo → blocos, com seções lidas, blocos testados, acerto (ponderado pelos cartões) e barra por estado; `?item=` abre direto na bibliografia.
- Biblioteca: o item abre num modal largo no computador (cabe na tela; edição recolhida em "Editar dados do item"), com bloco **Desempenho** (seções lidas, blocos testados, acerto, domínio e 3 dimensões) e atalho para as métricas; o item fica na URL (`/biblioteca?item=`). Leitor e Leitura e testes têm "‹ Biblioteca/Progresso" para voltar.

## RF-22 Andamento do plano pelo que foi feito [V3 — E21]
- Progresso de cada item do plano pela evidência, não por marcação manual: **1. ler o resumo** (seções marcadas como lidas nos resumos do item) e **2. responder os cartões** (cartões do item respondidos ao menos uma vez; meta 90%). Percentual = média das duas etapas (a que existir).
- Status automático (nunca rebaixa): começou a ler/responder → "Em andamento"; tudo lido e ≥ 90% dos cartões → "Concluído" (registrado no histórico do plano). A marcação manual continua valendo.
- **Situação do plano** (Plano e Hoje): adiantado / em dia / atrasado em dias, comparando os minutos do plano previstos até ontem com os minutos de cada item × progresso; antes do início do plano, tudo que foi feito conta como adiantamento.
- Item atual com as duas etapas, previsão do plano e botões "Continuar a leitura" e "Fazer os cartões" (os ainda não respondidos, na ordem das seções, 50 por vez).
- Semanas do plano mostram o percentual ou "✓ concluído" de cada item; o detalhe do item mostra seções lidas e cartões respondidos.
- Estudo livre (cartões respondidos ou seções lidas fora do cronômetro) conta como dia estudado para o aviso "Ontem ficou sem estudo".
