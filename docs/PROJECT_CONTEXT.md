# PROJECT_CONTEXT — StudyPilot

> Fase 0 (Discovery) · versão 0.1 · 10/12/2026 · status: **aguardando aprovação**

## 1. Objetivo do documento

Registrar o que já existe no acervo do usuário, o que a aplicação precisa aproveitar e o que ainda não existe. É a base factual para `PRODUCT_REQUIREMENTS.md`, `TECHNICAL_DECISIONS.md` e `RISKS.md`.

## 2. Quem usa e para quê

- Usuário único (Márcio), preparando-se para o PSCPP 2027 (Processo Seletivo à Categoria de Praticante de Prático), 1ª opção **ZP-19 – Rio Grande (RS)**.
- Uso em computador Windows e iPhone 14 Pro Max (Safari / PWA).
- Ritmo planejado: **15 h/semana** (11 h conteúdo + 2 h inglês/SMCP + 2 h revisão espaçada), conforme as premissas da aba *Cronograma*.

## 3. Inventário do acervo (pasta `PROJETO PRATICAGEM 2027`)

| Ativo | Onde está | Formato | Quantidade / estado | Uso na aplicação |
|---|---|---|---|---|
| **Planilha mestra** | `00 - Mapeamento Bibliografia PSCPP 2027.xlsx` | XLSX | 9 abas | Fonte do planejamento e da bibliografia |
| ↳ aba **Mapeamento** | idem | tabela | **85 itens** da bibliografia (colunas: Matéria, Nº, Nome da matéria, Referência, Capítulos/itens cobrados, Situação, Arquivo, Resumo, Ação, Prioridade, Início previsto, Feito?) | → `Discipline`, `BibliographicReference`, `Topic` (código do item, ex.: `IV-4`) |
| ↳ aba **Cronograma** | idem | tabela | **51 semanas** (16/11/2026 → 07/11/2027), 5 fases; cada semana lista itens com horas (ex.: `IV-4 NORMAM-311/DPC (11h)`), horas de inglês/SMCP e de revisão; coluna *Feito?* | → `StudyPlanItem` (granularidade semanal) |
| ↳ abas Resumo, Saiu ou mudou, ZP-19 Rio Grande, Legenda, Validação PDFs… | idem | tabela | apoio | Importação seletiva (ZP-19, mudanças normativas) |
| **Bibliografia oficial** | `00_OFICIAL/BIBLIOGRAFIA - FINAL.pdf`, `Conteudo Programatico - FINAL.pdf`, `normam-311.pdf` (Anexo 2-B) | PDF com texto | vigente (2026) | Fonte oficial da lista de itens e capítulos |
| **Resumos revisados** | `0X_*/resumos/*.docx` | DOCX (Arial 9, 2 colunas, ★ = alteração, refs entre parênteses) | **~78 arquivos**, todos os 85 itens cobertos | → `Summary` (versão derivada em Markdown, vinculada ao DOCX original) |
| **Livros / PDFs** | `0X_*/livros/` | PDF (alguns escaneados) | dezenas, até ~110 MB cada | Apenas referência externa (link/nome); **não** embutir no app |
| **Normas vigentes** | `0X_*/normas_vigentes/` | PDF oficial | **~55 arquivos** (leis, decretos, NORMAMs, resoluções IMO, Lista de Auxílios-Rádio 15ª ed.) | → `Legislation` / `LegalProvision` (texto extraído e validado) |
| **Provas anteriores** | `00_OFICIAL/editais_e_provas_anteriores/` | PDF com texto | 2006, 2008, 2011, 2012 (+ consolidado *Provas_2006_2012-com-gabarito*, 140 p., gabarito marcado com "( X )") | → `Question` com origem **oficial** |
| **Questões e simulados antigos** | `08_Questoes_e_Simulados/` | DOC/DOCX/PDF/XLS | 9 simulados c/ gabarito, questões por obra, Guido, Hércules, 2011 | → `Question` com origem **terceiros/cursos** (validar) |
| **Dados ZP-19** | `09_ZP-19_Rio_Grande/` + aba *ZP-19* | XLSX/JPG | vagas e notas 2006–2012 | Painel informativo (fora do MVP) |
| Planejamento antigo | `10_Planejamento/Planejamento_antigo/` | XLS/MPP | histórico 2013–2020 | Não importar (substituído pelo Cronograma) |

## 4. Ambiente técnico disponível

- Computador do usuário: Windows; acesso pelo Claude via pastas conectadas e um shell Linux (VM) com **Node 22**, **npm 10**, **git** e **Python 3** (com `openpyxl`, `python-docx` utilizável, `pdftotext`).
- Não há repositório de código existente nem padrão de stack anterior do usuário a respeitar.
- O usuário tem iPhone 14 Pro Max; PWA no iOS exige servir a aplicação por **HTTPS** (service worker).

## 5. O que já existe × o que precisa ser construído

| Já existe | Precisa ser construído |
|---|---|
| Bibliografia mapeada (85 itens) com códigos estáveis | Modelo de dados e importador da planilha |
| Cronograma semanal de 51 semanas | Visão diária/semanal/mensal sobre o cronograma **sem alterar as datas originais** |
| Resumos revisados (DOCX) | Conversão DOCX → Markdown rastreável + leitor |
| Normas oficiais em PDF | Extração de dispositivos (artigos/itens) + controle de versão |
| Provas oficiais 2006–2012 com gabarito | Importador de questões + marcação de questões desatualizadas por mudança normativa |
| — | Flashcards, FSRS, questões, simulados, caderno de erros, estatísticas, backup, PWA |
| — | **Nenhum flashcard existe ainda** (precisam ser criados a partir dos resumos) |

## 6. Observações que afetam o escopo

1. **Data de início:** a especificação fala em início em **janeiro/2027**, mas o Cronograma começa em **16/11/2026** (hoje é a semana 4). Ver pergunta P1 em `PRODUCT_REQUIREMENTS.md`.
2. **Granularidade do plano:** o Cronograma é **semanal** (itens + horas por semana). A visão "diária" terá de ser derivada (distribuição sugerida pelos dias), sem reescrever a planilha.
3. **Cobertura:** a planilha marca todos os 85 itens com resumo "OK", mas isso significa *material disponível*, não *estudado* nem *dominado* (regra de negócio 12).
4. **Direitos autorais:** livros e resumos derivados de obras pagas não podem ficar publicados em site público; o conteúdo deve entrar no app por arquivo local, nunca pelo repositório/hospedagem.
