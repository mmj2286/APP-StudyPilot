# Instruções para o Claude Code — StudyPilot

- Leia `constitution.md` antes de qualquer mudança; ela prevalece sobre specs e código.
- Fluxo SDD: atualizar spec/critérios → implementar → testes (`npm test`) → atualizar `docs/STATUS.md` e `docs/TECHNICAL_DECISIONS.md`.
- Uma etapa por vez (ver `docs/implementation-plan.md`); não avançar com testes falhando.
- Nunca colocar conteúdo protegido (resumos, livros, normas extraídas, questões) no repositório; `tools/out/` é ignorado.
- Mobile-first (430×932), offline, sem login, sem dependências pagas.
- Textos da interface em português claro; toda tela com título, objetivo em uma frase e uma ação principal.
- Sincronização (TD-16): toda gravação define `updatedAt`; nunca apagar registros fisicamente (usar `deletedAt`); a tabela `device` (chave do GitHub) nunca entra em backup, sincronização, log ou commit.
