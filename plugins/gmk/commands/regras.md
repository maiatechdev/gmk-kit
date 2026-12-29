---
description: "Instalar no projeto as regras por tipo de arquivo (testes, stories, segredos)"
argument-hint: "[vazio]"
---
Copie para a pasta `.claude/rules/` do projeto atual os modelos de regras do GMK, sem sobrescrever nenhum arquivo que já exista.

1. Os modelos estão em `${CLAUDE_PLUGIN_ROOT}/regras/`: `gmk-testes.md`, `gmk-stories.md` e `gmk-segredos.md`.
2. Crie `.claude/rules/` se não existir.
3. Para cada modelo, copie só se o destino ainda não existir. Se existir, não toque nele, não leia nem compare o conteúdo, e só avise que foi mantido.
4. Não leia nem mostre o conteúdo de arquivos de segredo do projeto.
5. Responda numa linha por arquivo: copiado ou mantido. Diga que cada regra só entra no contexto quando um arquivo do tipo correspondente é lido ou editado e que o usuário pode editar ou apagar os arquivos copiados.
