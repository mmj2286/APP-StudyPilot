# StudyPilot — Praticagem (PSCPP 2027)

Aplicativo web pessoal (PWA: funciona offline, sem login) para estudar a bibliografia do PSCPP 2027 com **3 h por dia**: plano semanal, resumos, cartões com repetição espaçada (FSRS) e sessão guiada do dia.

- **Usar:** https://mmj2286.github.io/APP-StudyPilot/ — guia rápido dentro do app em **Ajustes → Guia rápido de uso**.
- **Especificação (SDD):** `constitution.md` (prevalece), `specs/`, `docs/` · **Estado atual:** `docs/STATUS.md` · **Decisões:** `docs/TECHNICAL_DECISIONS.md`.

## O que tem no MVP (E0–E6)
| Tela | Para quê |
|---|---|
| **Hoje** | Escolher o tempo e **Iniciar estudo de hoje** (Revisão · Conteúdo novo · Prática · Fechamento, com cronômetro); item do dia; horas e sequência; dia perdido |
| **Plano** | Plano ativo a partir de 04/01/2027 (datas calculadas), reordenar, mover, reprogramar, histórico; planilha original intacta |
| **Biblioteca** | 85 itens, busca em todos os resumos, editar/incluir/arquivar, ler resumo, abrir PDF original (PC) |
| **Estudar** | Revisar cartões (5–20 min, 1 minuto), validar rascunhos, meus cartões, criar cartão |
| **Progresso** | Horas, 14 dias, retenção real, itens concluídos |
| **Ajustes** | Sincronização, pasta dos PDFs (PC), backup/restauração, ritmo de estudo |

## Executar localmente
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # testes de unidade e de tela (Vitest)
npm run build    # gera dist/
npm run e2e      # fluxos F-01 a F-06 (Playwright; WebKit, ou PW_CHROME=/caminho/do/chrome)
```

## Publicação
Cada push na branch `main` roda **testes (Vitest) + fluxos ponta a ponta no WebKit (Playwright, 430×932)** e, se tudo passar, publica no GitHub Pages (`.github/workflows/deploy.yml`). O app instalado se atualiza sozinho (TD-15); a versão aparece no rodapé de Ajustes.

## Instalar no iPhone
Safari → https://mmj2286.github.io/APP-StudyPilot/ → Compartilhar → **Adicionar à Tela de Início**. Use sempre pelo ícone (o Safari guarda os dados separados). Checklist de conferência: `docs/IPHONE_CHECKLIST.md`.

## Dados
- **No aparelho:** IndexedDB (Dexie). Funciona sem internet.
- **Sincronização (opcional, TD-16):** repositório **privado** do usuário (`APP-StudyPilot-dados`) via API Git do GitHub; a chave fica só no aparelho. Mesmo ambiente no celular e no PC.
- **Backup:** Ajustes → **Exportar backup** (no iPhone, "Salvar em Arquivos" → iCloud Drive). **Restaurar** mostra uma prévia e guarda antes uma cópia automática; com a sincronização ligada, a restauração substitui também os outros aparelhos.
- **PDFs originais:** ficam só no PC. No Chrome/Edge, Ajustes → **Conectar pasta do projeto**; o botão "Abrir original" lê o arquivo do disco (nada é enviado).

## Conteúdo (nunca neste repositório — constituição, art. 9º)
As ferramentas de `tools/` rodam no computador e gravam direto no repositório privado de dados; os aparelhos recebem pela sincronização. Saídas intermediárias ficam em `tools/out/` (ignorada pelo Git).

```bash
# 1. Planilha → bibliografia e plano
python tools/extract_plan.py "../00 - Mapeamento Bibliografia PSCPP 2027.xlsx" tools/out/plan-raw.json
npx tsx tools/publish-plan.ts tools/out/plan-raw.json ../APP-StudyPilot-dados

# 2. Resumos DOCX → leitor (precisa de LibreOffice para imagens EMF/WMF)
python tools/convert_summaries.py ".." tools/out/plan-raw.json tools/out/summaries.json
npx tsx tools/publish-summaries.ts tools/out/summaries.json ../APP-StudyPilot-dados

# 3. Rascunhos de cartões
python tools/generate_cards.py tools/out/summaries.json tools/out/cards.json
npx tsx tools/publish-cards.ts tools/out/cards.json ../APP-StudyPilot-dados

# depois: commit + push no repositório de dados
```
Reimportar é seguro: o que foi editado/validado no app é preservado (TD-18, TD-19, TD-20).

## Pilha
Vite · React 19 · TypeScript · Tailwind 4 · vite-plugin-pwa · Dexie · Zod · ts-fsrs · DOMPurify · Vitest · Playwright. Sem dependências pagas, sem servidor próprio.
