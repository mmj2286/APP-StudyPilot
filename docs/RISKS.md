# RISKS — StudyPilot

> Fase 0 (Discovery) · versão 0.1 · 10/12/2026
> Escala: Probabilidade (B/M/A) × Impacto (B/M/A).

| # | Risco | P | I | Mitigação |
|---|---|---|---|---|
| R-01 | **Perda de dados** (limpeza do Safari, troca de aparelho, erro de restauração) — não há conta nem nuvem | M | A | App instalado como PWA; `navigator.storage.persist()`; lembrete de backup (M-6); validação + confirmação antes de restaurar; backup automático antes de qualquer restauração/migração; teste automatizado exportar→restaurar |
| R-02 | **Migração de esquema corromper dados** numa atualização | M | A | Migrações Dexie versionadas e testadas com dados reais; backup automático pré-migração |
| R-03 | **Extração imperfeita de DOCX/PDF** (tabelas, colunas, OCR ruim, figuras) | A | M | Scripts com relatório de conferência; conteúdo marcado como "derivado"; links para o arquivo original; revisão por amostragem antes de gerar o pacote |
| R-04 | **Conteúdo sem fonte ou inventado** (cartões/questões gerados) | M | A | Campo `sourceLocator` obrigatório; `validationStatus = rascunho` até aprovação; nada gerado é apresentado como oficial (regras 13–15) |
| R-05 | **Direitos autorais** — publicar resumos/livros em site público | M | A | TD-05: site só com código; conteúdo entra por arquivo local; `.gitignore` em `tools/out/` |
| R-06 | **Limitações do iOS/Safari** (PWA, service worker, áudio, armazenamento, teclado) | M | M | Testes Playwright WebKit + checklist em aparelho real a cada etapa; evitar APIs não suportadas no iOS |
| R-07 | **Escopo grande × tempo** (prova em 2027; estudo não pode parar por causa do software) | A | A | MVP enxuto (E0–E6) utilizável em poucas semanas; o estudo continua pelos resumos enquanto o app evolui; nenhuma etapa bloqueia o uso das anteriores |
| R-08 | **Bibliografia mudar no edital 2027** (previsto para jul/2027) | M | M | Bibliografia versionada por edital (M-8); itens marcados "necessita atualização"; questões/cartões ligados ao item recebem `ChangeNotice` |
| R-09 | **Alterações normativas** durante a preparação (novas NORMAMs/emendas IMO) | A | M | `ProvisionVersion` + `ChangeNotice`; usuário valida antes de atualizar; a versão estudada é preservada |
| R-10 | **Questões oficiais desatualizadas** (provas 2006–2012 com normas antigas) | A | M | Marcação `outdated` com nota da norma atual; filtro "só questões vigentes" nos simulados |
| R-11 | **Métrica de domínio enganosa** | M | M | Níveis qualitativos com regra explícita e explicação na tela (PRODUCT_REQUIREMENTS §5); limiares ajustáveis |
| R-12 | **Excesso de cartões** (fila diária insustentável) | M | M | Limite diário de cartões novos; priorização por importância do item e proximidade do plano; modo "1 minuto" |
| R-13 | **Dependência de bibliotecas de terceiros** abandonadas | B | M | Poucas dependências, todas populares e MIT; camada `domain/` isolada (FSRS substituível) |
| R-14 | **Sem HTTPS não há PWA no iPhone** | B | A | Hospedagem estática gratuita com HTTPS (TD-11) — depende da resposta P2 |
