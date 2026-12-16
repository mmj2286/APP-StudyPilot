# Plano de implementação — StudyPilot

> Fase 2 · versão 1.0 · 10/12/2026 · Fonte: `constitution.md`, `specs/*`, `docs/TECHNICAL_DECISIONS.md`.

## 1. Arquitetura

```
┌──────────────── Navegador (iPhone Safari / desktop) ────────────────┐
│  UI (React + Tailwind)  →  features/*  (telas e fluxos)              │
│            │                                                         │
│            ▼                                                         │
│  domain/*  (funções puras: FSRS, fila do dia, domínio, rebase plano) │
│            │                                                         │
│            ▼                                                         │
│  data/*  (Dexie/IndexedDB, repositórios, migrações, backup)          │
│  schemas/* (Zod – tipos únicos para app, backup e pacote)            │
│  Service worker (vite-plugin-pwa) – cache do app shell               │
└─────────────────────────────────────────────────────────────────────┘
          ▲ arquivo JSON (pacote de conteúdo / backup)
┌─────────┴──────── Computador do usuário ──────────┐
│ tools/*.py  planilha + DOCX + PDF → pacote JSON    │
└───────────────────────────────────────────────────┘
```

- **Hospedagem:** GitHub Pages (repositório `mmj2286/APP-StudyPilot`), deploy automático por GitHub Actions a cada push na `main`.
- **Roteamento:** `HashRouter` + `base: './'` → funciona em qualquer caminho do Pages e offline.
- **Fonte:** pilha do sistema (SF Pro no iPhone), sem fontes externas (offline).

## 2. Estratégias

| Tema | Estratégia |
|---|---|
| Persistência | Dexie; `db.version(n)` + `upgrade()`; teste de migração com dados de exemplo; backup automático antes de migrar/restaurar |
| PWA | `vite-plugin-pwa` (generateSW, autoUpdate), manifest com ícones 192/512 + maskable + `apple-touch-icon`, `display: standalone`, `viewport-fit=cover` |
| Backup | Export/Import JSON validado por Zod; prévia e confirmação; CSV de revisões |
| Conteúdo | Scripts Python em `tools/` geram `tools/out/*.json` (ignorado no git) |
| Testes | Vitest + Testing Library + fake-indexeddb (unidade/integração); Playwright WebKit 430×932 a partir da E5; checklist manual no iPhone por etapa |
| Qualidade | TypeScript strict; `src/domain` com cobertura ≥ 90%; CI bloqueia deploy se testes falharem |

## 3. Etapas (pequenas e verificáveis)

| Etapa | Escopo | Saída verificável | Critérios |
|---|---|---|---|
| **E0** | Esqueleto Vite/React/TS, Tailwind, rotas das 5 seções com objetivo em uma frase, PWA, CI + deploy no Pages | URL pública instalável no iPhone | `acceptance-criteria.md` E0 |
| **E1.5** | Sincronização opcional via repositório privado no GitHub (TD-16), Dexie v2 com tabela local `device` | Mesmo ambiente no celular e no computador | E1.5 |
| **E1** | Esquema Dexie v1, schemas Zod, configurações (3 h/dia, 04/01/2027), backup/restauração, lembrete | Exportar→apagar→restaurar idêntico | E1 |
| **E2** | `tools/extract_plan.py` + `tools/publish-plan.ts` (Mapeamento + Cronograma → repositório privado de dados, TD-18), validação na sincronização, Biblioteca (85 itens, cobertura), Plano (original + ativo rebaseado; dia/semana/mês/lista; reprogramar) | Plano de 04/01/2027 visível no iPhone | E2 |
| **E3** | `tools/import_summaries.py` (DOCX→MD com seções de ~15 min), leitor com marcador e notas | 78 resumos legíveis | E3 |
| **E4** | Cartões (P&R, cloze, V/F, número), validação de rascunhos, FSRS (`ts-fsrs`), sessões 5–20 min, modo 1 minuto, rascunhos gerados dos "Pontos p/ decorar" | Revisar cartões offline | E4 |
| **E5** | Tela Hoje + sessão guiada de 3 h (4 blocos), cronômetro, horas dia/semana/mês, dia perdido | "Iniciar estudo de hoje" funcionando | E5 |
| **E6** | Endurecimento iPhone, Playwright WebKit, README (execução, publicação, backup) | MVP aprovado no aparelho | E6 |
| V2 | E7 questões (provas 2006–2012) · E8 caderno de erros · E9 legislação · E10 revisão inteligente · E11 progresso/domínio | | |
| V3 | Simulados, cumulativos, lacunas, relatórios, caderno ZP-19 | | |
| **E13** | Índice de confiança (RF-14): Chutei/Dúvida/Seguro/Certeza antes da resposta; quadrantes; calibração | ilusões e acertos frágeis priorizados | E13 |
| **E14** | Domínio em 3 dimensões: memorizar (cartões), resolver (questões), relacionar (mapa) | "o que eu realmente aprendi" por item | E14 |
| **E15** | Calculadora de manobra e estabilidade com passo a passo, desenho e modo treino (só fórmulas da bibliografia) | | E15 |
| **E16** | RIPEAM visual: luzes, marcas e sinais sonoros; busca por situação; quiz | | E16 |
| **E17** | Identificação de partes em desenhos originais (SVG), agendada pelo FSRS | | E17 |
| **E18** | Mapa de conhecimento: disciplina → capítulo → conceito, dependências e lacunas | | E18 |

Meta: MVP (E0–E6) pronto antes de **04/01/2027**, para o plano começar já no app.

## 4. Fluxo de trabalho por etapa (SDD)
1. Atualizar spec/critérios da etapa → 2. plano curto no PR/commit → 3. implementar → 4. testes → 5. verificar critérios (incl. iPhone) → 6. atualizar docs e `docs/STATUS.md` → 7. registrar decisões em `TECHNICAL_DECISIONS.md`.
