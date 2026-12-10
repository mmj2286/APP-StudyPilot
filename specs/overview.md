# Visão geral — StudyPilot

> Versão 1.0 · 10/12/2026 · Fase 1 (especificação)

## Em uma frase
Aplicativo web pessoal (PWA, offline, sem login) que transforma a bibliografia do PSCPP 2027, o Cronograma e os resumos revisados em **3 horas diárias de estudo ativo**: ler pouco, recuperar muito, revisar no momento certo e medir domínio por evidência.

## Usuário e contexto
- Usuário único, iPhone 14 Pro Max + computador Windows.
- Início do plano ativo: **segunda-feira, 04/01/2027**; capacidade **3 h/dia** + horas extras eventuais.
- Prova: PSCPP 2027 (edital previsto para jul/2027); 1ª opção ZP-19 Rio Grande.

## Como o usuário estuda com o app (o fluxo central)
1. Abre o app → tela **Hoje** mostra uma única ação: **Iniciar estudo de hoje (3 h)**.
2. O app conduz os 4 blocos do dia (revisão → conteúdo novo → prática → fechamento), cada um com cronômetro e explicação curta.
3. Cada erro vai para o caderno de erros e volta nas próximas revisões.
4. O nível de domínio de cada item da bibliografia sobe só com acertos espaçados.

## Módulos (12) e prioridade
| # | Módulo | Release |
|---|---|---|
| 1 | Hoje (dashboard) | MVP |
| 2 | Planejamento | MVP |
| 3 | Biblioteca/bibliografia | MVP |
| 4 | Resumos | MVP |
| 5 | Flashcards | MVP |
| 8 | Revisão espaçada (FSRS) | MVP |
| 12 | Backup e configurações | MVP |
| 6 | Questões e exercícios | V2 |
| 9 | Caderno de erros | V2 |
| 7 | Legislação | V2 |
| 10 | Revisão inteligente | V2 |
| 11 | Desempenho | V2 |
| 8 | Simulados | V3 |

## Navegação
`Hoje` · `Plano` · `Biblioteca` · `Estudar` (Cartões, Questões, Legislação, Revisão, Simulados, Erros) · `Progresso` — barra inferior no iPhone, lateral no desktop.

## Documentos relacionados
`constitution.md` · `specs/learning-methods.md` · `specs/functional-requirements.md` · `specs/non-functional-requirements.md` · `specs/data-model.md` · `specs/user-flows.md` · `specs/acceptance-criteria.md` · `docs/TECHNICAL_DECISIONS.md` · `docs/RISKS.md`
