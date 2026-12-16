# Modelo de dados — StudyPilot

> Versão 1.0 · 10/12/2026 · IndexedDB (Dexie). Tipos definidos em Zod (`src/schemas`), fonte única para app, backup e scripts.

## Convenções
- Todas as entidades: `id` (UUID v4), `createdAt`, `updatedAt` (ISO), `deletedAt?` (exclusão lógica).
- Datas de calendário: `YYYY-MM-DD`; instantes: ISO 8601 com fuso.
- `source` (obrigatório em conteúdo de estudo): `{ itemCode, locator, file? }` — ex.: `{ itemCode: "IV-4", locator: "NORMAM-311, art. 2.48" }`.

## Entidades

### Bibliografia
| Entidade | Campos | Índices |
|---|---|---|
| `Discipline` | `code` (I–VII), `name`, `order` | `code` |
| `BibItem` | `itemCode` (ex.: IV-4), `disciplineCode`, `title`, `author`, `edition`, `year`, `type` (livro, norma, resolução IMO, publicação, artigo), `chaptersRequired`, `bookFile?`, `summaryFiles[]`, `priority`, `editalVersion` (ex.: "2026"), `status` (não iniciado, em estudo, revisado, dominado, precisa atualização, complementação) | `itemCode`, `disciplineCode`, `status` |
| `Topic` | `itemCode`, `parentId?`, `title`, `order`, `importance` (1–3) | `itemCode`, `parentId` |

### Planejamento
| Entidade | Campos | Índices |
|---|---|---|
| `PlanVersion` | `kind` (original/ativo), `startDate`, `weeklyHours`, `createdFrom` (arquivo + hash), `notes` | `kind` |
| `PlanWeek` | `planVersionId`, `weekNumber`, `start`, `end`, `phase`, `originalText`, `hoursContent`, `hoursEnglish`, `hoursReview` | `[planVersionId+weekNumber]` |
| `PlanItem` | `planVersionId`, `weekId`, `itemCode?`, `activityType` (leitura, resumo, legislação, cartões, questões, simulado, erros, inglês), `plannedDate`, `estimatedMin`, `actualMin`, `status`, `rescheduledFromId?`, `notes` | `plannedDate`, `itemCode`, `status` |
| `StudySession` | `start`, `end`, `durationMin`, `block` (revisão, conteúdo, prática, fechamento, extra), `planItemId?`, `itemCode?`, `isExtra` | `start`, `itemCode` |

### Conteúdo
| Entidade | Campos | Índices |
|---|---|---|
| `Media` | `blob`, `mime`, `caption`, `source` | — |

### Memorização
| Entidade | Campos | Índices |
|---|---|---|
| `Card` | `type` (qa, cloze, tf, number, match, sequence, image_occlusion), `front`, `back`, `clozeText?`, `mediaId?`, `mnemonic?`, `explanation?`, `itemCode`, `topicId?`, `summarySectionId?`, `source`, `origin` (usuário, gerado, importado), `validation` (rascunho, validado, rejeitado), `tags[]`, `suspended` | `itemCode`, `validation`, `origin` |
| `CardState` | `cardId`, FSRS: `due`, `stability`, `difficulty`, `elapsedDays`, `scheduledDays`, `reps`, `lapses`, `state` (new, learning, review, relearning), `lastReview?` | `due`, `state` |
| `ReviewLog` | `cardId`, `reviewedAt`, `rating` (1–4), `responseMs`, `typedAnswer?`, `stateBefore`, `sessionId?`, `confidence?` (1–4, E13) | `cardId`, `reviewedAt` |

### Prática (V2/V3)
| Entidade | Campos | Índices |
|---|---|---|
| `Question` | `type`, `statement`, `alternatives[]`, `correct`, `explanation`, `alternativeNotes[]`, `itemCode`, `source`, `origin` (oficial, terceiros, gerado, usuário), `exam?` ({ano, numero}), `validation`, `outdated?`, `outdatedNote?`, `difficulty` | `itemCode`, `origin`, `outdated` |
| `QuestionAttempt` | `questionId`, `answeredAt`, `answer`, `isCorrect`, `timeMs`, `context` (treino, revisão, simulado), `simulationId?` | `questionId`, `answeredAt` |
| `Simulation` | `config`, `questionIds[]`, `startedAt`, `finishedAt?`, `score?`, `summary?` | `startedAt` |
| *(0.13.0, TD-30)* | Implementado: `questions` (`itemCode`, `kind` unica/afirmativas/vf/caso/ingles, `stem`, `statements?[]`, `options[5]`, `answer` 0–4, `explanation`, `points`, `source`, `origin`, `validation`, `tags`) e `simulations` (`config`, `items[]` com cópia da questão — inclusive as geradas de cartões —, `answers[]`, `marked[]`, `startedAt`, `deadline`, `finishedAt?`, `score?`). As tentativas ficam em `reviewLogs` (`stateBefore: 'simulado'`, `cardId` = `q:<id>` ou o id do cartão), como o caderno (TD-27), em vez de `QuestionAttempt`. | `questions: id, itemCode, validation`; `simulations: id, startedAt` |
| `ErrorRecord` | `sourceType` (card, question), `sourceId`, `itemCode`, `given`, `correct`, `count`, `lastAt`, `note?`, `status` (aberto, resolvido) | `itemCode`, `status` |

### Legislação (V2)
| Entidade | Campos | Índices |
|---|---|---|
| `Norm` | `itemCode`, `title`, `authority`, `kind` (lei, decreto, NORMAM, portaria, resolução), `publicationDate`, `versionLabel`, `sourceFile`, `sourceUrl?`, `status` (vigente, revogada) | `itemCode` |
| `Provision` | `normId`, `parentId?`, `type` (capítulo, seção, artigo, parágrafo, inciso, alínea, item), `label`, `text`, `order`, `versionLabel`, `relatedIds[]` | `normId`, `parentId` |
| `ProvisionVersion` | `provisionId`, `text`, `versionLabel`, `changedAt`, `source`, `status` (pendente, validada) | `provisionId` |
| `ChangeNotice` | `entityType`, `entityId`, `message`, `status` (pendente, resolvido) | `status` |

Implementado em 0.11.0 (TD-28), de forma enxuta: tabelas `norms` (`itemCode`, `title`, `kind`, `versionLabel`, `sourceFile`, `textHash`, `status` vigente/pendente, `pendingVersionLabel?`, `validatedAt?`) e `provisions` (`normId`, `parentId?`, `type`, `label`, `heading?`, `text`, `note?`, `order`, `revoked?`, `pendingChange?` novo/alterado/removido, `pendingText?`, `pendingNote?`, `changedAt?`). A versão pendente fica no próprio dispositivo (`pending*`) em vez de `ProvisionVersion`; o aviso de cartão afetado é derivado (`changedAt` do dispositivo > `updatedAt` do cartão) em vez de `ChangeNotice`. `Card.provisionId?` liga o cartão de lacuna ao dispositivo. Índices: `norms: id, itemCode`; `provisions: id, normId, parentId`. Sincronização: `provisions` por norma (`sync/v1/provisions/<normId>.json`).

### Sistema
| Entidade | Campos |
|---|---|
| `Setting` | `hoursPerDay` (3), `studyDays` (seg–dom), `desiredRetention` (0,90), `newCardsPerDay` (20), `backupReminderDays` (7), `planStartDate` (2027-01-04) |
| `Summary` *(E3)* | `itemCode`, `itemCodes[]`, `title`, `sections[]` {id, title, level, html, text, minutes}, `assetIds[]`, `sourceFile`, `sourceHash` |
| `SummaryAsset` *(E3)* | `itemCode`, `mime`, `width`, `height`, `data` (base64 WebP) |
| `UserNote` *(E3)* | `summaryId`, `sectionId`, `kind` (nota/destaque/lida), `text`, `highlight` |
| `BackupMeta` | `lastExportAt`, `lastImportAt`, `appVersion`, `schemaVersion` |
| `device` *(v2, só no aparelho)* | `deviceId`, `sync` {owner, repo, branch, token, enabled}, `seen` (caminho → sha), `lastSyncAt`, `lastError`, `forcePush`, `resetId` — nunca entra em backup nem na sincronização |

## Regras derivadas (não armazenadas)
- **Domínio do item** (5 níveis) — calculado de `ReviewLog`, `QuestionAttempt`, `StudySession`, `ErrorRecord`; regras e limiares em `PRODUCT_REQUIREMENTS.md` §5, ajustáveis.
- **Fila do dia** — vencidos (`CardState.due ≤ hoje`) + novos do item do dia (até o limite) + questões, cortada pela capacidade do dia.

## Formatos de arquivo
- **Pacote de conteúdo** `studypilot-pack-AAAAMMDD.json`: `{ schemaVersion, generatedAt, source: { planilha, hashes }, disciplines, bibItems, topics, plan, summaries, cards, questions, norms, provisions, media }`. Importação faz *merge* por chave natural (`itemCode`, `sourceHash`, id estável) sem tocar no progresso.
- **Backup** `studypilot-backup-AAAAMMDD-HHMM.json`: dump completo de todas as tabelas + `BackupMeta`.

## Conteúdo estruturado (V3, TD-39)
| Tabela | Campos | Índices |
|---|---|---|
| `Content` (`contents`) | `kind` (`ripeam` · `diagrama` · `conceito`), `itemCode`, `title`, `data` (validado por tipo no domínio), `source`, `validation`, `tags` | `kind`, `itemCode` |
- Dexie v6. Sincroniza em `sync/v1/contents/<itemCode>.json`; aparelhos com versão antiga ignoram a pasta.
