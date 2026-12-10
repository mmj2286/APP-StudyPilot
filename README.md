# StudyPilot — Praticagem (PSCPP 2027)

Aplicativo web pessoal (PWA, offline, sem login) para estudo ativo da bibliografia do PSCPP 2027: plano de 3 h/dia, resumos, cartões com repetição espaçada (FSRS), questões, legislação e simulados.

- **Especificação:** `constitution.md`, `specs/`, `docs/`
- **Estado atual:** `docs/STATUS.md`

## Executar localmente
```bash
npm install
npm run dev      # http://localhost:5173
npm test         # testes
npm run build    # gera dist/
```

## Publicação
Cada push na branch `main` roda os testes e publica no GitHub Pages (`.github/workflows/deploy.yml`).
Primeira vez: no GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Instalar no iPhone
Abrir https://mmj2286.github.io/APP-StudyPilot/ no **Safari** → botão Compartilhar → **Adicionar à Tela de Início**.

## Dados e conteúdo
- Os dados de estudo ficam só no aparelho (IndexedDB). Use **Ajustes e backup** para exportar/restaurar (etapa E1).
- O conteúdo (resumos, normas, questões) **não** fica neste repositório: é gerado no computador pelos scripts de `tools/` e importado no app como arquivo.
