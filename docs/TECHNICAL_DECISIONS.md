# TECHNICAL_DECISIONS — StudyPilot

> Fase 0 (Discovery) · versão 0.1 · 10/12/2026 · status: **proposta, aguardando aprovação**
> Formato: cada decisão tem contexto, escolha, alternativas descartadas e consequência (ADR curto).

## TD-01 — Aplicação SPA estática com Vite + React + TypeScript (em vez de Next.js)

- **Contexto:** sem backend, sem login, local-first, PWA, publicação gratuita.
- **Decisão:** Vite 6 + React 19 + TypeScript (strict). Build gera arquivos estáticos.
- **Alternativas:** Next.js (sugerido na spec) — traz SSR, rotas de servidor e convenções que não serão usadas; exportação estática do Next funciona, mas o service worker e o roteamento offline ficam mais trabalhosos. SvelteKit — bom, mas foge da sugestão React.
- **Consequência:** menos dependências, build simples, deploy em qualquer hospedagem estática. Mantém React/TS/Tailwind sugeridos.

## TD-02 — Persistência em IndexedDB via Dexie.js, com migrações versionadas

- **Decisão:** Dexie 4; `db.version(n).stores(...).upgrade(...)` para cada mudança de esquema; teste automatizado de migração v(n-1) → v(n) com dados reais de exemplo.
- **Alternativas:** localStorage (limite ~5 MB, síncrono); SQLite WASM/OPFS (mais pesado e frágil no Safari).
- **Consequência:** dados sobrevivem a atualizações; `navigator.storage.persist()` é solicitado na primeira execução.

## TD-03 — Repetição espaçada com FSRS (biblioteca `ts-fsrs`, licença MIT)

- **Decisão:** usar `ts-fsrs` com notas Errei/Difícil/Bom/Fácil → Again/Hard/Good/Easy; retenção-alvo padrão 0,90 (ajustável).
- **Alternativa:** SM-2 (mais simples, menos preciso).
- **Consequência:** algoritmo atual e testado; parâmetros e log de revisões guardados para recalibrar no futuro.

## TD-04 — PWA com `vite-plugin-pwa` (Workbox)

- **Decisão:** precache do app shell, manifest com ícones e `apple-touch-icon`, tela cheia (`display: standalone`), `viewport-fit=cover` e `env(safe-area-inset-*)`.
- **Consequência:** instalável no iPhone pelo Safari (Compartilhar → Adicionar à Tela de Início); app instalado não sofre a limpeza automática de dados do Safari para sites não usados.

## TD-05 — Conteúdo fora do código: "pacote de conteúdo" JSON importado pelo usuário

- **Contexto:** resumos derivam de livros com direitos autorais; o site será público.
- **Decisão:** o repositório e o site contêm **só código**. Bibliografia, plano, resumos, normas e questões entram por um arquivo `studypilot-pack-AAAAMMDD.json` gerado localmente pelos scripts de importação e aberto no app (computador ou app Arquivos/iCloud no iPhone).
- **Consequência:** nada protegido fica público; o mesmo mecanismo serve de backup.

## TD-06 — Scripts de importação em Python, fora do app

- **Decisão:** pasta `tools/` com scripts Python:
  - `import_plan.py` — lê as abas Mapeamento e Cronograma (openpyxl) → JSON;
  - `import_summaries.py` — DOCX → Markdown (python-docx), preservando negrito, vermelho (ênfase), ★, listas, imagens (como mídia) e a referência entre parênteses;
  - `import_exams.py` — PDFs das provas (pdftotext) → questões com gabarito;
  - `import_legislation.py` — PDFs de normas → dispositivos (Art./§/inciso/alínea/item);
  - `build_pack.py` — valida tudo com JSON Schema e gera o pacote.
- **Alternativa:** fazer parsing de DOCX/PDF no navegador (mammoth.js/pdf.js) — viável para importações avulsas, mas pior para o lote inicial e para revisão humana. Fica como melhoria futura (importação avulsa no app).
- **Consequência:** extração auditável, reexecutável e com relatório de conferência.

## TD-07 — UI: Tailwind CSS 4 + componentes acessíveis (Radix UI primitives) + ícones Lucide

- **Decisão:** design system mínimo próprio (tipografia, 3 tons neutros + 1 cor de destaque + verde/âmbar/vermelho para estados), mobile-first, navegação inferior no celular e lateral no desktop.
- **Gráficos:** Recharts (simples, leve o suficiente para poucos gráficos).
- **Markdown:** `react-markdown` + `rehype-sanitize` (impede HTML/script vindo de arquivos importados).

## TD-08 — Validação de dados com Zod

- Todo dado importado (pacote, backup) e todo formulário passa por esquema Zod; o mesmo esquema gera o JSON Schema usado pelos scripts Python.

## TD-09 — Roteamento com React Router (modo hash ou history com fallback)

- Funciona em hospedagem estática e offline.

## TD-10 — Testes

- **Unidade/integração:** Vitest + Testing Library + `fake-indexeddb` (FSRS, cálculo de domínio, importação, backup/restauração, migrações).
- **E2E:** Playwright com **WebKit** (motor do Safari) e viewport do iPhone 14 Pro Max (430×932), além de Chromium desktop.
- **Manual em aparelho real:** checklist no iPhone a cada etapa (instalação, offline, persistência após fechar).

## TD-11 — Hospedagem gratuita com HTTPS (a confirmar — pergunta P2)

- **Proposta:** GitHub Pages (ou Cloudflare Pages) publicando o build estático a partir do repositório.
- **Desenvolvimento local:** `npm run dev` no computador; teste no iPhone pela URL publicada (service worker exige HTTPS).

## TD-12 — Sincronização futura sem servidor obrigatório

- Modelo de dados com `id` UUID, `updatedAt` e `deletedAt` (exclusão lógica) em todas as entidades → permite no futuro mesclar backups ou sincronizar por arquivo/iCloud sem reescrever o esquema.

## TD-13 — Cópias automáticas locais antes de restaurar (E1)

- **Contexto:** RF-12 exige backup antes de operações destrutivas; baixar um arquivo automaticamente no iPhone interromperia o fluxo.
- **Decisão:** antes de restaurar (ou migrar), o estado atual é guardado na tabela `snapshots` do próprio IndexedDB (últimas 3), com botão "Voltar" em Ajustes. O backup em arquivo continua sendo a proteção contra perda do aparelho.
- **Consequência:** desfazer uma restauração errada é imediato; o lembrete de backup cobre a perda do aparelho.

## TD-14 — Exportação no iPhone pela folha de compartilhamento (E1)

- Em telas de toque com suporte a `navigator.share({ files })`, o backup abre a folha de compartilhamento ("Salvar em Arquivos"); nos demais casos, download direto.

## TD-15 — Atualização automática do app instalado (correção pós-E1)

- **Problema encontrado na validação da E1:** o service worker continuava servindo a versão anterior (E0); a nova só aparecia após duas recargas — no iPhone, que retoma o app em vez de recarregar, a atualização podia não aparecer.
- **Decisão:** `registerSW` com recarga automática quando há versão nova (`skipWaiting` + `clientsClaim`), verificação ao abrir, ao voltar para o app (`visibilitychange`) e a cada hora; versão/etapa/data de publicação exibidas em Ajustes.
- **Consequência:** o usuário sempre vê a última etapa publicada e consegue confirmar qual versão está usando.

## TD-16 — Sincronização entre aparelhos via repositório privado no GitHub (E1.5)

- **Necessidade:** "o que eu configuro na versão mobile precisa aparecer na versão de desktop" — mesmo ambiente nos dois aparelhos, sem servidor pago (usuário escolheu a opção A).
- **Decisão:** sincronizar com um repositório **privado** do próprio usuário (`studypilot-dados`) pela API Git do GitHub, usando uma chave *fine-grained* (somente esse repositório, Contents: leitura e escrita).
  - Dados em `sync/v1/<tabela>/<parte>.json`: históricos (revisões, sessões) por mês, resumos por item, o resto num arquivo por tabela. JSON canônico (chaves e registros ordenados) → o sha do blob é calculado no aparelho e só arquivos alterados são lidos/enviados.
  - Cada rodada: lê o que mudou → junta registro a registro (vale o `updatedAt` mais recente; exclusão só lógica via `deletedAt`) → envia tudo num **único commit** (avanço sem força). Se outro aparelho gravou no meio, repete (até 3×).
  - Gatilhos: abrir o app, voltar para ele, reconectar e 5 s após qualquer alteração (ganchos do Dexie); ao sair do app envia o que estiver pendente.
  - Restaurar backup com sincronização ligada: o próximo envio substitui o GitHub e grava `sync/v1/reset.json`; os outros aparelhos guardam cópia automática e adotam os dados restaurados (não "ressuscitam" registros antigos).
  - Tabela local `device` (Dexie v2): chave, estado, shas conhecidos. Fica fora do backup e da sincronização; `meta` e cópias automáticas também não sincronizam.
- **Alternativas descartadas:** Gist (limite de tamanho, sem commits atômicos de vários arquivos), Firebase/Supabase (conta/serviço externo, contraria art. 5º/8º), QR com a chave (no iPhone abre no Safari, cujo armazenamento é separado do app instalado).
- **Consequências:** exige internet para sincronizar (estudo continua offline); regra nova para o código: **toda gravação define `updatedAt`, e nada é apagado fisicamente** (só `deletedAt`). O histórico de commits do repositório privado funciona como backup adicional com versões.

## TD-17 — Campos numéricos: rascunho livre + botões − e + (correção pós-E1.5)

- **Problema:** campo `type=number` controlado pelo valor salvo, validando a cada tecla — apagar para redigitar, digitar "3,5" (vírgula do iPhone) ou passar por valores fora do intervalo era descartado, e o campo parecia travado.
- **Decisão:** o campo guarda um rascunho de texto enquanto está em edição e só valida/salva ao sair (ou OK no teclado), aceitando vírgula e ajustando ao intervalo/passo; botões − e + de 44 px para o celular; o intervalo permitido aparece na dica.
- **Consequência:** padrão para todo campo numérico futuro do app.

## TD-18 — Importação direta no repositório privado e plano ativo calculado (E2)

- **Pedido do usuário:** não fazer importação pelo app; o Claude importa. Resumos e planilha de referência: pasta `PROJETO PRATICAGEM 2027` (não o Dropbox).
- **Decisão:** `tools/extract_plan.py` lê a planilha no computador → `tools/out/plan-raw.json` (ignorado pelo Git); `tools/publish-plan.ts` (roda com `tsx`) monta as entidades com as mesmas funções puras do app (`src/domain/planImport.ts`), valida com Zod e grava em `sync/v1/...` do repositório privado, num commit. Os aparelhos recebem pela sincronização.
  - IDs estáveis (`bib-I-1`, `orig-w01-01`, `ativo-I-1`) e campo `importedAt`: na reimportação, registro com `updatedAt == importedAt` (intocado) é atualizado; registro editado no app é preservado e relatado.
  - O app valida com Zod tudo que chega pela sincronização; se algo estiver inválido, a rodada é abortada sem alterar nada e o erro aparece em Ajustes.
- **Plano ativo:** uma linha por item (ordem + horas); semanas e dias são calculados por `src/domain/planSchedule.ts` (12 h/semana de conteúdo novo, ajustável), em vez de datas fixas — reordenar/mudar horas/reprogramar é só recalcular. O plano original (51 semanas e trechos da planilha) fica imutável.
- **Consequência:** nenhuma etapa de importação para o usuário; o histórico de commits do repositório privado registra cada importação.

## TD-19 — Resumos no app e PDFs originais só no computador (E3)

- **Conversão:** `tools/convert_summaries.py` lê os DOCX revisados da pasta `PROJETO PRATICAGEM 2027` (não o Dropbox) e gera HTML simples por seção: títulos, negrito/itálico/sublinhado, cores com significado (vermelho, azul…; preto/cinza viram texto normal), realce, listas, tabelas com sombreamento, caixas de texto, ★. Seções = títulos detectados por estilo, faixas (tabela de 1 célula), CAPÍTULO/numeração, MAIÚSCULAS ou ">>". DOCX não citados na planilha são ignorados (versões antigas).
- **Imagens:** WebP (máx. 1000 px, qualidade 70); EMF/WMF via LibreOffice. Tabela própria `summaryAssets` (um arquivo por item no repositório) — 78 imagens ≈ 1,2 MB; resumos ≈ 4 MB de texto.
- **Publicação:** `tools/publish-summaries.ts` grava `summaries`/`summaryAssets` no repositório privado; resumo igual não muda, alterado é substituído, sumido é arquivado. Notas/destaques/seções lidas ficam em `userNotes` (kind `nota`/`destaque`/`lida`) e nunca são tocados.
- **Segurança:** o app limpa o HTML com DOMPurify (só tags de formatação; `style` só `color`/`background-color`).
- **Leitor:** sumário, busca no resumo e em todos os resumos (sem acento), destaque por seleção (ancorado pelo texto citado), notas por seção, "marcar como lida" (exclusão lógica ao desmarcar).
- **PDFs originais (decisão do usuário: ficam só no PC):** nada de PDF no GitHub (1,13 GB, arquivo > 100 MB, direitos autorais). No Chrome/Edge do computador, a File System Access API dá acesso de leitura à pasta escolhida pelo usuário; o identificador da pasta fica na tabela local `device` (não sincroniza, não vai para backup) e o PDF abre numa aba via `blob:`. `extract_plan.py` resolve os PDFs citados na planilha e grava só os que existem (`bookFiles`).
- **Desempenho da sincronização:** cache por arquivo (assinatura = quantidade + maior `updatedAt` + ids extremos) evita reserializar resumos/imagens a cada rodada.

## TD-20 — Cartões, FSRS e rascunhos gerados (E4)

- **Agendamento:** `ts-fsrs` (FSRS-6) com a retenção de Ajustes (padrão 0,90), *fuzz* ligado e passos curtos de aprendizagem (1 min, 10 min): cartão novo volta na mesma sessão até o primeiro acerto. Estado em `cardStates` (1 por cartão); cada resposta vira `reviewLogs` (histórico nunca apagado).
- **Sessão:** fila = vencidos (mais atrasados primeiro, intercalando matérias) + novos até o limite diário (contado pelos logs do dia), na ordem do plano ativo. Sessão de 5/10/15/20 min termina quando o tempo acaba (o cartão em curso é concluído); modo 1 minuto = só vencidos, 60 s. Notas: Errei/Difícil/Bom/Fácil com o intervalo previsto em cada botão; dica mnemônica aparece depois de "Errei".
- **Tipos no MVP:** P&R, lacuna (`{{resposta}}` no texto), V/F e número (resposta digitada opcional). Fonte obrigatória (item + seção do resumo).
- **Rascunhos:** `tools/generate_cards.py` lê os resumos convertidos e cria rascunhos por regras simples — rótulo em negrito + ":" → P&R; número/prazo/percentual em negrito ou cor → lacuna de número; linhas com ★ ganham a etiqueta "mudança". No máximo 6 por seção, sem duplicatas. IDs estáveis (`g-<hash>`); `publish-cards.ts` preserva cartões validados, rejeitados ou editados e arquiva rascunhos que deixaram de ser gerados. Nada entra na revisão sem o usuário aprovar (✓/✎/✕).
- **No app:** criar cartão a partir de um trecho destacado do resumo (lacuna pré-preenchida).
- **Repositório:** cartões gravados em um arquivo por item (`sync/v1/cards/<item>.json`).

## TD-21 — Sessão guiada do dia e progresso (E5)

- **Blocos:** 3 h = Revisão 20 · Conteúdo 90 · Prática 40 · Fechamento 30 (learning-methods §5); 30 min/1 h/2 h têm cortes próprios; outros tempos, proporcional em múltiplos de 5 (`domain/day.ts`).
- **Cronômetro:** estado da sessão guiada só no aparelho (localStorage), calculado por horários — continua certo ao abrir resumo/cartões ou fechar o app; pausa não conta. Barra fina no topo mostra o bloco e o tempo em qualquer tela. Cada bloco concluído (≥ 1 min) vira `StudySession`, que sincroniza; as horas do dia/semana/mês e a sequência vêm só dessas sessões.
- **Cada bloco abre a tela certa:** Revisão → cartões vencidos; Conteúdo → resumo do item do dia (calculado pelo plano ativo) e "terminei o item"; Prática → cartões intercalados + validar rascunhos do item (questões na V2); Fechamento → refazer os erros do dia ou SMCP; Hora extra → adiantar rascunhos do próximo item.
- **Dia perdido:** ontem era dia de estudo, havia conteúdo previsto e não houve sessão → Recuperar (sessão de hoje +1 h), Empurrar (reprograma a partir de hoje) ou Dividir (reprograma e soma ao conteúdo semanal o atraso ÷ semanas restantes, arredondado a 0,5 h). Tudo registrado no histórico do plano; o plano original não muda.
- **Progresso (MVP):** horas hoje/semana/mês, 14 dias em barras, sequência, respostas em 7 dias, retenção real (Bom/Fácil em revisões de cartões maduros, 30 dias), cartões aprovados, seções lidas, itens concluídos.

## TD-22 — Entrega do MVP: testes ponta a ponta e ajustes para o iPhone (E6)

- **Playwright** com o perfil "iPhone 14 Pro Max" (WebKit, 430×932) cobre F-01 a F-06 com dados **fictícios** (`tests-e2e/fixtures/backup.json`, gerado por `make-fixture.ts`). Roda no GitHub Actions antes de publicar (o deploy depende dele). No ambiente de desenvolvimento sem WebKit, `PW_CHROME` usa o Chrome instalado.
- **iPhone:** campos com 16 px no celular (o Safari dá zoom em fontes menores), `touch-action: manipulation`, `text-size-adjust`, barra do leitor posicionada abaixo da barra do cronômetro (`--guided-h`).
- **Primeiro uso:** sem dados e sem sincronização, a tela Hoje mostra boas-vindas em 3 passos; guia rápido em `/ajuda` (link em Ajustes).
- **Checklist manual** do aparelho em `docs/IPHONE_CHECKLIST.md` (instalação, offline, reabrir, reiniciar, backup/restauração).

## TD-23 — Cartões reescritos (opção B, a pedido do usuário)

- Os rascunhos automáticos da 1ª geração (TD-20) eram literais e cheios de abreviaturas. Decisão do usuário: reescrever **todos** os cartões, item a item, na ordem do plano; os testes do usuário (aprovados/rejeitados) foram descartados.
- Processo: `tools/dump_sections.py` mostra o resumo por seção → o Claude escreve os cartões em `tools/out/cards-b/<resumo>[.pN].json` ({s, t, f, b, e?, item?, tags?}) → `tools/lint_cards_b.py` barra abreviaturas (p/, c/, qdo, emb, máx…), seções inexistentes, V/F sem resposta e textos longos → `tools/publish-cards-b.ts` publica (IDs `b-<hash>`, etiqueta "reescrito"; preserva o que o usuário editou; lotes não apagam lotes anteriores; `--arquivar-antigos` arquiva os `g-*`, seus estados e respostas).
- **Foco por peso (revertido em 11/12/2026):** cortar cartões pelo peso das provas antigas foi desfeito a pedido do usuário — a distribuição do próximo PSCPP é incerta. O conjunto completo voltou (sem conteúdo exclusivo da ZP-19).
- Regras de escrita: pergunta autoexplicativa com a norma/obra no início; sem abreviaturas (siglas por extenso na 1ª vez em cada cartão); uma informação por cartão; números com unidade e condição; V/F para pegadinhas; só o que está no resumo.
- Respostas de revisão arquivadas (`deletedAt`) deixam de contar nas estatísticas.

## Estrutura de diretórios proposta

```
StudyPilot/
├─ constitution.md
├─ docs/                      # Fase 0 (este conjunto) + implementation-plan.md
├─ specs/                     # Fase 1 (overview, FR, NFR, data-model, user-flows, acceptance)
├─ tools/                     # scripts Python de importação + schemas
│  ├─ import_plan.py  import_summaries.py  import_exams.py
│  ├─ import_legislation.py  build_pack.py
│  └─ out/                    # pacotes gerados (NÃO versionado – .gitignore)
├─ public/                    # ícones, manifest
├─ src/
│  ├─ app/                    # rotas, layout, navegação
│  ├─ features/
│  │  ├─ dashboard/  planning/  library/  summaries/
│  │  ├─ flashcards/  questions/  legislation/  review/
│  │  ├─ simulations/  errors/  stats/  backup/
│  ├─ domain/                 # regras puras: fsrs, mastery, priorização, plano
│  ├─ data/                   # Dexie (db.ts, migrations/), repositórios
│  ├─ schemas/                # Zod (fonte única de tipos)
│  ├─ ui/                     # componentes reutilizáveis
│  └─ lib/                    # utilidades
├─ tests/                     # unit, integration, e2e (Playwright)
└─ package.json
```

## Modelo de dados (resumo — detalhamento na Fase 1, `specs/data-model.md`)

Todas as entidades têm `id` (UUID), `createdAt`, `updatedAt`, `deletedAt?`.

| Entidade | Campos principais (além dos da spec) | Relações |
|---|---|---|
| `Discipline` | `code` (I–VII), `name`, `order` | 1–N `BibliographicReference` |
| `BibliographicReference` | `itemCode` (ex.: IV-4), `title`, `author`, `edition`, `year`, `type`, `chaptersRequired` (texto do edital), `status`, `filePath?`, `editalVersion` | N–1 Discipline; 1–N Chapter/Topic/Summary |
| `Chapter` | `referenceId`, `parentId?`, `title`, `order` | árvore |
| `Topic` | `disciplineId`, `referenceId`, `chapterId?`, `parentId?`, `title`, `importance` (1–3), `difficulty` (1–3) | alvo de flashcards, questões, sessões |
| `StudyPlanWeek` | `weekNumber`, `start`, `end`, `phase`, `originalText`, `hoursContent`, `hoursEnglish`, `hoursReview` | 1–N StudyPlanItem |
| `StudyPlanItem` | `weekId`, `referenceId?`, `topicId?`, `activityType`, `plannedDate` (imutável), `estimatedMinutes`, `actualMinutes`, `status`, `rescheduledTo?`, `notes` | histórico preservado |
| `StudySession` | `start`, `end`, `durationMin`, `activityType`, `planItemId?`, `topicId?` | — |
| `Summary` | `referenceId`, `topicId?`, `markdown`, `sourceFile`, `sourceHash`, `extractedAt`, `version`, `isDerived=true` | — |
| `Highlight` | `summaryId`, `range`, `color`, `note`, `forReview` | — |
| `Media` | `blob`/`dataUrl`, `mime`, `sourceRef`, `caption` | usada por Summary/Flashcard/Question |
| `Flashcard` | `type` (8 tipos), `front`, `back`, `clozeText?`, `mediaId?`, `topicId`, `referenceId`, `sourceLocator` (ex.: "NORMAM-311, 2.48"), `origin` (usuário/gerado/importado), `validationStatus` | 1–1 `CardState`; 1–N `ReviewLog` |
| `CardState` (FSRS) | `due`, `stability`, `difficulty`, `elapsedDays`, `scheduledDays`, `reps`, `lapses`, `state` | — |
| `ReviewLog` | `flashcardId`, `reviewedAt`, `rating`, `responseMs`, `stateBefore` | base da retenção |
| `Question` | `type`, `statement`, `alternatives[]`, `correctAnswer`, `explanation`, `alternativeNotes[]`, `origin` (oficial/terceiros/gerado/usuário), `examRef?` (ano, nº), `validationStatus`, `outdated?` + `outdatedNote` | 1–N QuestionAttempt |
| `QuestionAttempt` | `questionId`, `answeredAt`, `answer`, `isCorrect`, `timeSpentMs`, `context` (treino/simulado/revisão) | — |
| `Legislation` | `title`, `issuingAuthority`, `kind`, `publicationDate`, `sourceUrl`, `sourceFile`, `versionLabel`, `effectiveDate`, `status` | 1–N LegalProvision |
| `LegalProvision` | `legislationId`, `parentId?`, `provisionType`, `identifier` (ex.: Art. 12, §2º), `text`, `versionLabel`, `relatedIds[]` | 1–N ProvisionVersion |
| `ProvisionVersion` | `provisionId`, `text`, `versionLabel`, `changedAt`, `source`, `validatedByUser` | controle de alteração (RF-07) |
| `ChangeNotice` | `entity`, `entityId`, `kind`, `oldValue`, `newValue`, `status` (pendente/validado) | sinaliza cartões/questões afetados |
| `Simulation` | `config` (filtros, nº, tempo), `questionIds[]`, `startedAt`, `finishedAt`, `score`, `byDiscipline` | 1–N QuestionAttempt (context = simulado) |
| `ErrorRecord` | `sourceType` (questão/flashcard), `sourceId`, `topicId`, `givenAnswer`, `correctAnswer`, `recurrence`, `notes`, `status` | alimenta revisão |
| `Setting` / `BackupMeta` | preferências, limiares de domínio, data do último backup | — |

`Mastery` não é tabela: é calculado a partir de `ReviewLog`, `QuestionAttempt`, `StudySession` e `ErrorRecord` (cache em memória).

## Etapas de implementação (resumo — detalhamento em `implementation-plan.md`, Fase 2)

| Etapa | Entrega | Critério de aceite principal |
|---|---|---|
| E0 | Esqueleto Vite/React/TS, Tailwind, rotas, navegação inferior/lateral, PWA instalável, CI de testes | App abre no desktop e instala no iPhone; Lighthouse PWA OK; testes rodam |
| E1 | Camada de dados (Dexie + Zod) + **backup/restauração JSON** | Exportar → apagar → restaurar devolve dados idênticos; migração testada |
| E2 | Importador da planilha (Mapeamento + Cronograma) + Biblioteca + Planejamento (semana/mês/lista/calendário, reprogramação) | 85 itens e 51 semanas importados; datas originais intactas após reprogramar |
| E3 | Importador de resumos (DOCX → MD) + leitor com destaque/notas | 78 resumos legíveis no iPhone sem zoom; cada um mostra arquivo-fonte e data de extração |
| E4 | Flashcards (criar/editar/8 tipos começando por P&R, cloze, V/F) + FSRS + sessões 5/10/15/20 min + validação de rascunhos | Próxima revisão calculada e persistida; sessão de 5 min funciona offline |
| E5 | Dashboard + "Iniciar estudo de hoje" + cronômetro de sessão + horas semana/mês | Botão abre a sequência do dia (plano + cartões vencidos); horas somam corretamente |
| E6 | Endurecimento iPhone + deploy + checklist real | Checklist do §12 da spec (parte MVP) aprovado no aparelho |
| V2 | E7 questões (provas oficiais) · E8 caderno de erros · E9 legislação + memorização · E10 revisão inteligente · E11 estatísticas e domínio | ver `specs/acceptance-criteria.md` |
| V3 | Simulados, simulados cumulativos, lacunas, priorização, relatórios, caderno ZP-19 | idem |

## TD-24 — Cartões v2: técnicas de memorização (11/12/2026)

- Contexto: o usuário quer memorizar todo o conteúdo, com cartões variados e técnicas avançadas (ver `specs/learning-methods.md` §7).
- Decisão: dois tipos novos — `caso` (situação prática, resposta digitável) e `desenho` (esboçar antes de virar) — e o campo `visual` (SVG simples). O mnemônico ("Para lembrar"), o esquema e o "Por quê" aparecem sempre no verso (`CardExtras`); a etapa separada de dica após erro saiu.
- Segurança: o SVG passa por DOMPurify (perfil SVG, sem script, link, `use`, `image`, `foreignObject` e `style`); o lint recusa SVG inválido, com script/link ou acima de 8 KB.
- Compatibilidade: campos novos são opcionais no Zod; dados antigos continuam válidos na sincronização.
- Publicação: `publish-cards-b` acrescenta dica/esquema/"por quê" aos cartões já validados pelo usuário só quando o campo está vazio, sem mudar o texto; cartões arquivados pela própria ferramenta voltam quando reaparecem nos arquivos.
- O app sincroniza no mesmo repositório de dados: `publish-cards-b` recusa publicar se o clone local estiver atrás do remoto (evita sobrescrever validações feitas no celular).
- Navio da memória: 12 estações fixas (`SHIP_LOCI` no Guia) usadas pelos mnemônicos de listas ordenadas.

## TD-25 — Rever a rodada e desfazer a nota (12/12/2026)

- Contexto: o usuário quer voltar ao cartão anterior e ver os cartões já feitos na rodada.
- Decisão: a sessão guarda, em memória, os cartões respondidos (com a nota, a fila e o placar de antes). O botão "Anterior" (e "Cartões desta rodada" no resumo final) abre a lista, do mais recente ao mais antigo, com frente, verso, Editar e Suspender.
- Desfazer: só a última nota, para não quebrar a fila nem estados de revisões posteriores do mesmo cartão. `undoReview` restaura o estado FSRS anterior (ou apaga logicamente o estado, se o cartão era novo) e apaga logicamente o registro de revisão — sem exclusão física (TD-16), com `updatedAt` novo para a sincronização.
- A lista vale enquanto a sessão está aberta; depois, os cartões continuam em Meus cartões.
- Aprovação em bloco: a pedido do usuário, os cartões v2 em rascunho foram aprovados no repositório de dados; os próximos lotes saem de `publish-cards-b` já aprovados (`--aprovados`).


## TD-26 — Treino por item em Meus cartões (12/12/2026)
O usuário não conseguia estudar só os cartões de um item (ex.: NORMAM-601) para testar. Botão "Treinar <item>" reaproveita a sessão por lista (`?cartoes=`), como "Testar esta seção": até 30 cartões aprovados embaralhados, sem limite de novos. Alternativa descartada: `?item=` na fila FSRS, que respeita o limite diário de novos e podia voltar vazia.

## TD-27 — Caderno de erros derivado do histórico (12/12/2026)
Em vez de uma tabela ErrorRecord que duplicaria os ReviewLogs (e poderia divergir na sincronização), o caderno é calculado por função pura (`domain/errors.ts`) a partir de `reviewLogs` (rating 1 = erro). A nota pessoal fica em `userNotes` com `kind: 'erro'`, `summaryId: 'caderno-de-erros'`, `sectionId = cardId` (sem migração de banco; sincroniza como as demais notas). Regras: resolvido = Bom/Fácil em 2 dias distintos após o último erro ("Difícil" não conta); recorrente = ≥ 2 erros e aberto. Questões (E7) usarão a mesma regra sobre suas tentativas.

## TD-28 — Legislação a partir do texto vigente, com versão pendente (12/12/2026)
- Extração no computador do usuário/sessão, nunca no repositório público: `tools/norm_text.py` (pdfplumber) descarta caracteres cortados por traço horizontal na meia altura da linha — é assim que os compilados do Planalto mostram redações antigas e revogadas; sublinhado de link (≈90% da altura) é mantido. `tools/import_norms.py` estrutura Título/Capítulo/Seção/Art./§/inciso/alínea/item (leis e decretos, inclusive o regulamento anexo aos decretos) e Capítulo/Seção/item n.n/n.n.n/alínea (NORMAM-311, capítulos 1–5). Quando o PDF repete um dispositivo sem tachar a redação antiga, fica o que tem "(Redação dada…)/(Incluído…)"; se o ato mais recente da nota é uma revogação, o texto vira "(Revogado)". Texto citado entre aspas em lei alteradora fica dentro do artigo que altera.
- Publicação só no repositório privado (`tools/publish-norms.ts`). Reimportação com texto diferente não sobrescreve: grava `pendingChange/pendingText` e a norma fica "pendente"; o app mostra anterior × nova e aplica ao tocar "Validar nova versão" (`changedAt`). Cartões de lacuna (`Card.provisionId`) mais antigos que `changedAt` mostram "texto da norma mudou — revise".
- Treinos não são cartões: perguntas geradas na hora; a resposta vai para `reviewLogs` com `cardId` `leg:<dispositivo>:n<k>|q` e `stateBefore: 'drill'`. Assim o caderno de erros (TD-27) os inclui sem tabela nova, a pergunta é reconstruída pelo id e `logsSince` (contagens do dia, sessão guiada, progresso) ignora treinos. Números escondíveis excluem referências (Lei nº, art., §, incisos, anos, Rev., listas de artigos) e enumerações; o extenso entre parênteses some junto ("100 m (cem metros)").
- Dexie v4: `norms`, `provisions` (índice `normId`) e `cards.provisionId`. Sincronização: `provisions/<normId>.json`.

## TD-29 — Domínio por item e revisão inteligente derivados (12/12/2026)
- Nada novo é gravado: o nível de cada item é calculado na hora (`domain/mastery.ts`) a partir dos cartões aprovados do item, das respostas (sem os treinos de legislação), da retenção FSRS estimada hoje (`get_retrievability`), do caderno de erros (TD-27) e de sinais de estudo (plano concluído/em andamento, sessão do item, seção lida). Assim o nível pode cair e não há o que sincronizar além das respostas.
- Acerto = nota diferente de "Errei" (Difícil ainda é lembrar; coerente com o caderno). Janela = últimas 20 respostas do item, para o nível refletir o momento. Limites em `Setting.mastery` (opcional; ausente = padrão 70%/2 dias; 85%/10/3 dias/7 dias/retenção 85%).
- Fila inteligente (`domain/smart.ts`): faixas vencidos → recorrentes → baixo domínio (itens "Revisado") → novos na ordem do plano (limite diário) + vistos dos próximos 3 itens → antigos (21+ dias sem revisão, menor retenção primeiro); cada faixa intercalada por matéria e cada cartão só na primeira faixa. Faixas extras (3–5) limitadas a 120 cartões. Revisar cedo um cartão não vencido é aceito pelo FSRS (o intervalo seguinte considera o tempo real decorrido). A sessão guiada usa esta fila no bloco de revisão.

## TD-30 — Simulados no formato PSCPP, banco de questões inéditas e questões geradas de cartões (12/12/2026)
- O usuário cancelou a importação das provas 2006–2012. Os editais 2008/2011/2012 e as provas (pasta do usuário) serviram só de referência de formato: objetiva, 5 opções, 0–70 pontos, eliminado abaixo de 35, 4 h, 49–71 questões com pesos de 0,4 a 2,0, muitas "afirmativas I–V", casos e questões em inglês. Nenhuma questão antiga entra no app.
- Prova completa = 60 questões / 240 min; nota = pontos obtidos ÷ pontos possíveis × 70. Distribuição entre matérias proporcional aos itens do edital (maiores restos). Ordem por matéria e item, como na prova.
- Fonte das questões: banco `questions` (inéditas, rascunho até aprovar; publicadas só no repositório privado por `tools/publish-questions.ts`, id estável por item+enunciado, nunca sobrescreve aprovada/rejeitada/editada) tem prioridade; o restante é gerado na hora de cartões aprovados com resposta curta (≤ 140 caracteres; distratores = respostas de cartões do mesmo item/matéria com mais palavras em comum, mesmo "formato" numérico/texto e tamanho parecido). Questões de cartão são marcadas como tal na revisão; são complemento enquanto o banco cresce.
- O simulado guarda uma cópia das questões (`items`) para a correção não mudar depois. Entregar grava uma resposta por questão em `reviewLogs` (`stateBefore: 'simulado'`; `cardId` = `q:<id>` ou id do cartão): o caderno de erros inclui os erros; respostas a cartões contam como evidência no domínio por item; `logsSince` (contagens do dia, sessão guiada) ignora simulado, treino de questões e treino de legislação. Prazo vencido entrega sozinho.
- **Ajuste 0.13.1 (13/12/2026, pedido do usuário):** questões geradas de cartões de texto ficavam desconexas (enunciado "X × Y" e opções que eram respostas de outros cartões). Agora só viram questão cartões com pergunta completa (termina em "?") e resposta numérica única ("15 dias", "600 mm", "80%"); as opções erradas são números da mesma unidade — até 2 de outros cartões do item/matéria e o resto variações "redondas" do valor (percentual ≤ 100%) — em ordem crescente. O resto vem só do banco de questões inéditas; se faltar questão, o simulado sai menor e o tempo é proporcional (≈ 4 min/questão). No computador (≥ 1024 px) a questão usa duas colunas (enunciado/afirmativas | opções) e altura fixa da janela, sem rolar a página; letras a–e respondem e as setas navegam. A escolha de matérias mostra o nome de cada matéria e quantas questões ela tem.
- **Ajuste 0.13.2 (13/12/2026, pedido do usuário após o 1º simulado):** (1) questões devem ficar o mais próximo possível da banca da Marinha — enunciado com contexto (caso, situação a bordo/na Capitania) e bibliografia com autor/obra/edição ou norma no próprio enunciado; enunciado de uma linha fica para os cartões. Por isso o simulado usa **só o banco de questões** (questões geradas de cartões saíram) e o lote piloto foi reescrito (40 questões, enunciado médio ~320 caracteres, 18 casos, 11 afirmativas I–V, 4 em inglês); o lote anterior foi retirado (soft delete). Cada questão mostra também "Bibliografia: <título do item>". (2) Em nenhuma tela aparece o código romano da matéria nem o código do item (ex.: "IV-9"): `data/names.ts` (`useNames`) traduz para o nome da matéria e o título do item. (3) Divisão de uso: resumos e simulados no computador (experiência prioritária, conferida em 1366×768 e 1280×720 sem rolar); cartões no iPhone.

## TD-31 — Questões conferidas pelo Claude entram aprovadas (13/12/2026)
- Pedido do usuário: não aprovar questão por questão. Antes de publicar, o Claude confere cada questão contra a fonte — texto vigente das normas (tabela `provisions`) para legislação e os cartões aprovados pelo usuário / resumos para as demais matérias: gabarito, cada distrator (precisa ser falso), cada afirmativa e o comentário. Só então publica com `tools/publish-questions.ts --conferidas` (validação "validado", tag `conferida-claude`). O usuário continua podendo rejeitar ou editar no app; questão que ele já aprovou, rejeitou ou editou nunca é sobrescrita.
- Lote piloto (40): todas as afirmações batem com a fonte; ajustes na conferência — distrator de fadiga trocado (não citava fato da Circular), comentário do efeito lateral reescrito e observação sobre os requisitos novos de cabos laterais (20–22 mm).

## TD-32 — Simulado sem repetir questões; repetida vem com alternativas reordenadas (13/12/2026)
- Pedido do usuário: as questões não devem se repetir entre simulados; se repetirem, reordenar as alternativas. `examHistory` conta, pelas cópias guardadas nos simulados anteriores (não descartados), quantas vezes e quando cada questão foi usada. Por matéria, `assemble` escolhe primeiro as nunca usadas, depois as usadas menos vezes e há mais tempo; questão já usada entra com as alternativas embaralhadas (`shuffleOptions`, gabarito remapeado). Sem tabela nova.
- Publicador: com `--conferidas`, questões aprovadas pelo próprio Claude (tag `conferida-claude`) podem ser corrigidas por republicação; as que o usuário rejeitou ou editou continuam intocadas.
- Conferência no PDF da NORMAM-311 e da LESTA: média quadrimestral = (fainas em A-2 + fainas em A-1) / (6 × práticos habilitados), tolerância de 40% (item 2.27.2) — confirmada; fixação de preço pela AM por até 12 meses, prorrogável por igual período — confirmada, mas o fundamento é o art. 15-A, § 3º da LESTA (não o art. 14); questão corrigida.

> **TD-32, nota (13/12/2026):** o id da questão é `sha1(itemCode|stem)`. Duas questões de afirmativas com a mesma introdução colidiam e a segunda sobrescrevia a primeira. Agora o publicador recusa a gravação quando o enunciado já existe com afirmativas diferentes. A exceção é a flag `--afirmativas-editadas`. As duas questões afetadas foram restauradas.

## TD-33 — Posição de leitura do resumo (14/12/2026)
- **Contexto:** o usuário não conseguia retomar a leitura no dia seguinte. O botão "Continuar" só levava à primeira seção não marcada como lida, e ele nem sempre marca as seções.
- **Decisão:** guardar `{seção no topo, fração rolada}` no `localStorage` (`studypilot:leitura:<id>`), com gravação após 400 ms parado e ao ocultar a aba. A restauração acontece ao abrir, salvo quando há `?s=` ou `?q=`, e é repetida aos 350 ms e aos 1,2 s, para compensar imagens que mudam a altura. A gravação só começa 1,5 s depois de abrir, para não sobrescrever a posição antiga.
- **Por que local e não sincronizado:** resumos são lidos no PC (decisão do usuário, 13/12). Isso evita uma tabela nova, que pediria uma nova versão do esquema, e gravações a cada rolagem na sincronização. Se a leitura passar a ser feita em mais de um aparelho, migrar para uma tabela sincronizada.
- **Teste:** F-15.

> **TD-33, revisão (0.14.1, 14/12/2026):** o usuário pediu para continuar a leitura ao trocar de aparelho (PC ⇄ iPhone). A posição agora também é sincronizada, como um `userNotes` com `kind: 'posicao'` (id `pos-<resumo>`, `sectionId` = seção no topo, `text` = fração rolada).
> - **Quando grava:** no `localStorage` a cada parada da rolagem. No registro sincronizado, no máximo a cada 60 s durante a leitura, ao sair do resumo e ao ocultar a aba ou trocar de app (`visibilitychange`/`pagehide`, que já dispara `syncNow`). Assim não há um commit por rolagem.
> - **Ao abrir:** vale a posição mais recente entre a local e a sincronizada. Se uma posição mais nova chegar pela sincronização depois de abrir, aparece "No outro aparelho você parou em … · Ir para lá".
> - **Ajuste junto:** "Ir ao início" cancela as reposições programadas da restauração.
> - **Compatibilidade:** um aparelho ainda na 0.14.0 recusaria o registro `posicao` na validação da sincronização (TD-18) e não alteraria nada; o PWA se atualiza sozinho ao abrir (`autoUpdate`).
> - **Testes:** `tests/readingpos.test.ts` e F-15 (posição recuperada só pela sincronização, sem a cópia local).

## TD-34 — Navegação fixa no computador (0.14.2, 14/12/2026)
- **Pedido do usuário:** no PC, a barra lateral e o botão Ajustes devem ficar visíveis durante a leitura; só o texto rola.
- **Decisão:** a partir de 768 px, a barra lateral fica `sticky` com altura da tela e rolagem própria, e a barra de Ajustes fica `sticky` no topo, com 60 px de altura (`--settings-h`) e abaixo da barra da sessão guiada. As barras fixas internas (`.sticky-under-bar`) passam a usar `top: calc(var(--guided-h) + var(--settings-h))`.
- **Ajustes junto:** a posição de leitura (TD-33) mede o topo útil pela base da barra de progresso do resumo (`topOffset()`), e não mais por um valor fixo. As seções ganharam `md:scroll-mt-44`.
- **No celular:** nada muda; a barra inferior já era fixa.

## TD-35 — Critério de cobertura do banco de questões (15/12/2026)
- Pedido do usuário: pelo menos 1 questão diferente por simulado quinzenal, até a quinzena anterior à prova, para cada item da bibliografia.
- 21 simulados quinzenais (17/01 → 24/10/2027). Cada item precisa de questões só a partir do simulado seguinte à sua entrada no cronograma (semanas do plano original mapeadas para o plano ativo).
- Normas pequenas que compartilham o mesmo resumo contam como um grupo (transferência de prático II-3 a II-7; DP III-14/15; manobrabilidade I-6/7; REB IV-22/25; IV-23/24; Bertram I-4/5): meta de 992 em vez de 1.133. O banco fechou com 1.000.
- Ferramentas locais (não versionadas, em `tools/out/`): `questions/common.py` (validações: 5 opções distintas, ≥ 4 afirmativas, enunciado ≥ 120 caracteres, rodízio da letra do gabarito) e `questions/gap.py` (falta por item/grupo).

## TD-36 — Índice de confiança (16/12/2026)
- Pedido do usuário: informar a confiança antes de ver a resposta e cruzar com o resultado para achar "acerta mas não domina" e "erra mas acredita que sabe".
- 4 níveis (1 Chutei · 2 Tenho dúvida · 3 Razoavelmente seguro · 4 Certeza); alta = 3–4. Quadrantes: domínio, acerto frágil, lacuna conhecida, ilusão de domínio.
- Gravado em `ReviewLog.confidence` (opcional; respostas antigas valem e ficam fora da calibração). No simulado, `Simulation.confidence[]` (0 = não informada) e copiado para os registros na entrega. Confiança é opcional no simulado para não alterar o ritmo de prova.
- Nos cartões os 4 botões substituem "Mostrar resposta" (custo zero de toques). A nota é limitada: Chutei → no máximo Difícil, Dúvida → no máximo Bom — um acerto inseguro não empurra o cartão para longe no FSRS.
- Domínio por item: acerto com Chutei não conta. Caderno de erros: erro com confiança alta = "errou com certeza", primeiro da lista e com aba própria.
- Revisão inteligente: faixa "ilusão" (último erro com confiança alta, sem acerto seguro depois) após os vencidos; faixa "frágil" (última resposta, nos últimos 14 dias, foi acerto com Chutei/Dúvida) após os recorrentes, dentro do limite de extras.
- Calibração: acerto real por nível comparado a 25/50/75/95%; viés ponderado indica excesso ou falta de confiança. Questões entram no relatório como `q:<id>`.
- Treino de legislação fica sem confiança nesta etapa (exercício de lacunas, já muito rápido).
- Dimensão "explicar" descartada pelo usuário; E14 usará memorizar, resolver e relacionar.

## TD-37 — Domínio em 3 dimensões (16/12/2026)
- Pedido do usuário: verificar se consegue memorizar, resolver e relacionar (explicar descartado), e não considerar domínio só por ter lido.
- Memorizar reaproveita o nível de TD-29 (cartões); resolver usa os registros `q:<id>` (treino e simulado), que antes ficavam fora do domínio; relacionar usa material já existente: cartões tipo "caso" ou com tag contraste/caso/relação (≈ 490) e questões de caso (218). E18 acrescentará cartões de relação do mapa com a tag "relacao".
- Critérios de resolver/relacionar: janela de 10, ok ≥ 80% com ≥ 5 (resolver) ou ≥ 3 (relacionar) respostas em ≥ 2 dias; fraco < 60%; evidência > 45 dias = parcial (prova de que "ainda lembra"). Chute (confiança 1) não é acerto.
- "Dominado" passa a exigir resolver e relacionar ok quando o item tem material; o rebaixamento é feito por `applyDims`, mantendo `itemMastery` intacto (testes de TD-29 continuam valendo).
- Dimensões sem material não bloqueiam; um item sem nenhuma resposta nunca é "aprendido".

## TD-38 — Calculadora de manobra e estabilidade (16/12/2026)
- Fórmulas levantadas nos resumos do repositório privado (busca por squat, BP, GM, trim, Froude etc.); entraram só as que têm fórmula e unidades claras no resumo. Vento/corrente (BP = 0,00008·área·V²; OCIMF 0,031/0,150·V²·área) ficaram de fora por falta da unidade de V no resumo.
- Fórmulas são fatos matemáticos e ficam no código público como funções puras; nenhum texto de livro vai para o repositório. A fonte é o código do item, exibido pelo nome (`useNames`).
- Definição declarativa (campos, faixas de sorteio, resultado de treino, tolerância) + `compute` que devolve resultados, passos, vereditos e notas. Desenhos em SVG próprio, parametrizados pelos valores.
- Treino não grava em `reviewLogs` nesta etapa (evita ruído na sincronização e no domínio); o placar é da rodada.
- Entrada numérica aceita "0,8", "0.8" e "120.000" (milhar).

## TD-39 — Conteúdo estruturado e RIPEAM visual (16/12/2026)
- Uma tabela genérica `contents` (kind + data validado por tipo) atende E16–E18 com uma só migração (Dexie v6) e uma só pasta de sincronização; o `data` é validado pelo esquema do tipo no domínio e registros inválidos são ignorados na tela.
- O catálogo do RIPEAM é "norma extraída": fica só no repositório privado (`tools/out/contents/ripeam.py` gera o JSON; `tools/publish-contents.ts` publica). O código público tem só o motor (setores, busca, quiz) e os desenhos.
- Modelo das luzes: nº de luzes de mastro, mastro de ré, bordos, alcançado, reboque, coluna circular (de cima para baixo), colunas de bordo (dragagem), fundeio vante/ré, intermitentes; o que se vê sai dos setores da Regra 21. Colunas circulares ficam acima das luzes de mastro no desenho para não se sobreporem quando vistas de frente.
- Quiz grava `rip:<id>` em `reviewLogs`; o caderno de erros e o domínio ignoram esses ids (não são cartões); servem para ordenar o próprio quiz (nunca vistas → erradas/chutadas → antigas).
- Aparelho com versão antiga ignora `sync/v1/contents/` (parseShardPath) e nunca apaga essa pasta.

## TD-40 — Desenhos com partes numeradas (16/12/2026)
- Desenhos feitos do zero em SVG (gerador privado `tools/out/contents/diagramas.py`), com nomes e explicações conferidos contra os resumos (Arte Naval cap. 1, amarras e âncoras; borda-livre). Onde o resumo não sustentava um detalhe (ex.: função extra do calcanhar), o texto foi cortado.
- Cada parte vira um cartão `image_occlusion` em vez de um quiz próprio: assim ganha FSRS, confiança, domínio, revisão inteligente e caderno de erros sem código novo. O cartão aponta para o desenho por `mediaId = <conteúdo>#<parte>`; o desenho é montado na hora (marcadores por código) e passa pelo `sanitizeSvg`.
- `tools/publish-contents.ts diagrama` publica o desenho e gera/atualiza os cartões (`cd-` + sha1), sem tocar nos que o usuário editou no app.
- Nomes perto da borda do desenho alinham para dentro; perto do rodapé, ficam acima do número.

## TD-41 — Mapa de conhecimento (16/12/2026)
- Conceito = registro `contents` tipo `conceito` com itens, resumo, palavras-chave e pré-requisitos (cada um com o "porquê"). A evidência não exige reetiquetar os 7.570 cartões: usa os cartões/questões dos itens do conceito cujo texto (sem acento) contém uma palavra-chave, mais os cartões de relação com a tag `conceito:<chave>`. A cobertura foi medida antes de publicar.
- Estado com o mesmo `evalDim` de TD-37 (janela 20, mínimo 5 respostas) — critérios iguais aos do domínio em 3 dimensões.
- Lacunas: base = fraco/não testado com dependentes; "pronto para avançar" = base ok e o próprio conceito não; "base fraca" = conceito praticado com pré-requisito fraco.
- Grafo em camadas da esquerda para a direita (cabe melhor no celular que de cima para baixo), ordenado pelo baricentro em ida-volta-ida para cruzar menos linhas.
- Cada dependência gera um cartão de relação (tag `relacao`), que entra na dimensão Relacionar de TD-37 e na revisão diária.

## TD-42 — Blocos de teste da leitura e formatação dos resumos (18/12/2026)
- Pedido do usuário: testes por seção curtos demais (mediana de 7 cartões por seção); poder pular e acumular para o fim; bullets com recuo errado.
- Bloco = seções seguidas até o alvo de cartões (12/24/40; padrão 24), respeitando começo de capítulo; calculado na hora (não grava nada), então trocar o tamanho não perde progresso.
- Pendente = cartão de seção lida sem resposta depois do `updatedAt` da marcação "lida"; a revisão do dia também conta como teste. Sessões de pendentes limitadas a 50 cartões.
- Formatação feita sobre o HTML já publicado (preserva ids de seção, leituras, destaques e as correções feitas direto no repositório) e também no conversor, para novas importações ficarem iguais. Regras: marcadores manuais → listas (marcador diferente = nível abaixo; lista real logo após vira sublista); item com ":" final → sublista dos seguintes até o próximo ":"; parágrafo todo sublinhado e curto → h3; parágrafos vazios saem. Conferência automática: texto sem marcadores idêntico em todas as seções.

## TD-43 — Desempenho por bloco (26/12/2026)
- Usuário estuda por Biblioteca → resumo → teste do bloco e quer medir assim. Escolha (aprovada): estado pela **última** tentativa; média só informativa.
- Tentativa = sessão (`sessionId` do log) com respostas a ≥ min(5, 30%) dos cartões do bloco; conta a 1ª resposta de cada cartão na sessão. Sem gravar nada novo: tudo derivado dos `reviewLogs`, então vale para testes já feitos.
- Blocos calculados com o tamanho escolhido no aparelho (`lib/blockSize`); trocar o tamanho recalcula sem perder histórico.
- Agregação resumo → item → matéria ponderada pelos cartões respondidos na última tentativa de cada bloco.
- O item aberto na Biblioteca fica na URL para o "voltar" do leitor reabrir o modal.

## TD-44 — Andamento do plano pelo que foi feito (29/12/2026)
- O usuário estuda lendo o resumo e depois fazendo os cartões, fora do cronômetro; o plano só mudava por marcação manual e não mostrava adiantamento. Agora o progresso vem das leituras ("lida") e das respostas (`reviewLogs`) — nada novo é gravado além do status.
- Concluído = todas as seções lidas + ≥ 90% dos cartões respondidos uma vez (90% para não travar por poucos cartões difíceis de achar). Item sem resumo: só cartões; sem cartões: só leitura.
- Ritmo em dias = (minutos feitos − minutos previstos até ontem) ÷ (conteúdo semanal ÷ 7). Minutos feitos = minutos previstos do item × progresso; assim o estudo fora do cronômetro conta.
- Status automático só promove (não iniciado → em andamento → concluído) e registra no histórico; nunca rebaixa nem mexe em "precisa revisar".
- Resumo com vários itens (ex.: Lei 2.180 + Leis 9.537/2.596) conta a leitura para todos os itens do resumo; os cartões contam pelo item de cada cartão.
