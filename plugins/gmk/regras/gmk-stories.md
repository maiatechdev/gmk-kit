---
paths:
  - "docs/stories/**"
---
# Stories

- Quem escreve a story é o `sm` e quem a valida é o `po`. Os outros papéis não mudam requisito nem critério de aceite.
- O `dev` edita na story só o status, as caixas das tarefas, o `Dev Agent Record` e o `Change Log`. O `qa` edita só o gate, o `QA Results`, o status e o `Change Log` (e escreve documentos de teste em `docs/qa/`). Nenhum dos dois muda requisito, critério ou escopo.
- Mude o status só pelas transições permitidas: `Draft`, `Ready`, `InProgress`, `InReview`, `Done`.
- Registre cada mudança de status no `Change Log`, com data e quem mudou.
- No máximo 2 voltas entre `dev` e `qa`; se a segunda revisão ainda falhar, pare e leve a decisão ao usuário.
