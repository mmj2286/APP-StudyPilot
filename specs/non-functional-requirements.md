# Requisitos não funcionais — StudyPilot

> Versão 1.0 · 10/12/2026

| ID | Requisito | Meta verificável |
|---|---|---|
| RNF-01 | **Mobile-first** | Todas as telas usáveis em 430×932 (iPhone 14 Pro Max) sem zoom; áreas de toque ≥ 44×44 pt; safe areas respeitadas |
| RNF-02 | **Offline** | Após o primeiro carregamento, todas as funções do MVP funcionam em modo avião |
| RNF-03 | **PWA** | Instalável pelo Safari ("Adicionar à Tela de Início"), abre em tela cheia com ícone e nome próprios |
| RNF-04 | **Persistência** | Dados sobrevivem a fechar o app, reiniciar o iPhone e atualizar a versão; `navigator.storage.persist()` solicitado |
| RNF-05 | **Desempenho** | Abrir o app ≤ 2 s no iPhone (após instalado); virar cartão ≤ 100 ms; iniciar sessão ≤ 1 s com 5.000 cartões |
| RNF-06 | **Integridade** | Exportar → restaurar reproduz 100% dos registros (teste automatizado); migrações testadas |
| RNF-07 | **Segurança** | Markdown sanitizado; arquivos importados validados por esquema; nenhuma execução de conteúdo importado; sem credenciais armazenadas |
| RNF-08 | **Clareza** | Toda tela tem título, objetivo em uma frase e uma ação principal; textos em português claro |
| RNF-09 | **Acessibilidade** | Contraste AA; navegação por teclado no desktop; suporte a fonte maior do iOS (Dynamic Type via rem) |
| RNF-10 | **Custo zero** | Nenhuma dependência paga; hospedagem estática gratuita |
| RNF-11 | **Manutenibilidade** | TypeScript strict; regras de aprendizagem em `src/domain` com cobertura de testes ≥ 90%; specs atualizadas a cada entrega |
| RNF-12 | **Privacidade/direitos** | Repositório e site sem conteúdo protegido (`tools/out/` no `.gitignore`); conteúdo só via arquivo local |
| RNF-13 | **Capacidade** | Suportar ≥ 10.000 cartões, 5.000 questões, 100 normas e 3 anos de histórico sem degradação perceptível |
