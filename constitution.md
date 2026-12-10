# Constituição do StudyPilot

> Princípios inegociáveis. Qualquer especificação, plano ou código que conflite com este documento está errado e deve ser corrigido — ou esta constituição deve ser emendada explicitamente pelo usuário.
> Versão 1.0 · 10/12/2026

## Artigo 1 — Finalidade
O StudyPilot existe para **aprovar o usuário no PSCPP 2027**. Toda funcionalidade deve aumentar retenção, prática ou foco. O que não contribui para isso fica de fora.

## Artigo 2 — Aprender antes de organizar
1. Estudo se mede por **evidência de recuperação** (acertos em cartões e questões ao longo do tempo), não por tarefas marcadas, horas registradas ou arquivos abertos.
2. A tela deve sempre responder **"o que faço agora?"** em um toque.

## Artigo 3 — Simplicidade e clareza
1. Interface **simples, explicativa e direta**: cada tela tem um objetivo principal e diz em uma frase o que fazer.
2. Nenhuma configuração é obrigatória para começar a estudar; valores padrão bons substituem opções.
3. Cada recurso de memorização explica, em uma linha, **por que** funciona.

## Artigo 4 — Tempo real do usuário
1. Capacidade padrão: **3 h por dia** (21 h/semana), com horas extras eventuais registradas como bônus.
2. A fila diária nunca deve exceder a capacidade do dia; o app corta o excesso por prioridade e mostra o que ficou para depois.

## Artigo 5 — Mobile-first, offline-first, sem login
1. A experiência no iPhone 14 Pro Max é a referência; o desktop é uma extensão.
2. Tudo o que foi carregado funciona sem internet.
3. Não há login, cadastro, servidor de dados nem nuvem obrigatória.
4. *(Emenda E1.5, 10/12/2026)* É permitida **sincronização opcional, sem servidor próprio, em repositório privado do usuário** (GitHub), para manter o mesmo ambiente no celular e no computador. O app continua funcionando sem ela; a chave de acesso fica só no aparelho e nunca entra em backup, repositório ou chat.

## Artigo 6 — Integridade dos dados
1. Nenhum dado do usuário pode ser perdido por atualização, migração ou restauração.
2. Backup em arquivo é parte do produto, não um extra; operações destrutivas exigem confirmação e geram backup automático antes.

## Artigo 7 — Rastreabilidade e veracidade
1. Todo cartão, questão, resumo e dispositivo legal aponta para sua **fonte** (item da bibliografia + localizador).
2. É proibido inventar referências, números ou redação normativa.
3. Conteúdo gerado fora do app entra como **rascunho** e só vai para as revisões depois de validado pelo usuário.
4. Questões só são rotuladas **oficiais** quando vierem de provas oficiais; versões normativas antigas são preservadas e sinalizadas.
5. Os originais (DOCX, PDF, planilha) nunca são alterados; o que o app guarda é derivado e identificado como tal.

## Artigo 8 — Sem custo recorrente
Nenhuma dependência paga, API de IA ou serviço hospedado é necessária para o funcionamento básico.

## Artigo 9 — Conteúdo protegido fora do repositório
O repositório público contém apenas código. Os dados pessoais sincronizados vão somente para o repositório **privado** do usuário (art. 5º, §4). Resumos, livros, normas extraídas e questões entram no app por arquivo local (pacote de conteúdo/backup) **ou** gravados pelas ferramentas de importação diretamente no repositório privado de sincronização do usuário *(emenda E2, 10/12/2026 — a pedido do usuário, sem passo de importação no app)*. Nunca no repositório público.

## Artigo 10 — Testabilidade e evolução incremental
1. Cada entrega é pequena, funcional, testada e utilizável no iPhone.
2. Regras de aprendizagem (agendamento, domínio, priorização) são funções puras com testes automatizados.
3. Documentação (specs, decisões, estado) reflete o código real.
