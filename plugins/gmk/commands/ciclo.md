---
description: "Ciclo de uma story: validar, implementar, revisar e fechar"
argument-hint: "[número da story, ex.: 1.2]"
---
Conduza o ciclo da story abaixo do começo ao fim, chamando os agentes certos em ordem. Você coordena; não faz o trabalho de nenhum papel por conta própria.

Story: $ARGUMENTS

## Antes de começar
1. Procure o arquivo da story em `docs/stories/`. Se não existir, pare e diga que ela precisa ser escrita antes (`/gmk:sm *rascunhar`). Não crie a story aqui.
2. Leia só o status e a lista de tarefas. O ciclo é retomável: comece pelo passo que corresponde ao status.

| Status | Começa em |
|---|---|
| `Draft` | passo 1 |
| `Ready` ou `InProgress` | passo 2 |
| `InReview` | passo 3 |
| `Done` | nada a fazer; diga que já está pronta |

3. Se a story tiver no máximo duas tarefas e um só arquivo afetado, diga numa linha que `dev` e `qa` sem os outros papéis já bastam (o custo é bem menor) e siga mesmo assim, a menos que o usuário peça para parar.

## Passos
1. **Validar.** Delegue ao agente `gmk:po` o `*validar` da story. `NO-GO`: pare e leve os apontamentos ao usuário. `GO`: siga.
2. **Implementar.** Delegue ao agente `gmk:dev` o `*desenvolver` da story em modo `autônomo`. Ele implementa, roda os testes e marca as tarefas.
3. **Revisar.** Delegue ao agente `gmk:qa` o `*revisar` da story, sem repassar o raciocínio do `dev`. A revisão precisa ser independente.
4. **Decidir pelo veredito do `qa`.**
   - `PASS` ou `WAIVED`: delegue ao `gmk:po` o `*fechar` e termine.
   - `FAIL`: delegue ao `gmk:dev` o `*corrigir-qa` e volte ao passo 3.
   - `CONCERNS`: leve as ressalvas ao usuário e espere a resposta, como o `qa` pede.

## Limites
- No máximo **3 voltas** entre `dev` e `qa`. Na terceira `FAIL`, pare e mostre o que continua falhando e o que o usuário pode decidir.
- Se um agente devolver uma pergunta ou pedir autorização, leve ao usuário e espere. Não responda por ele.
- Não faça commit, push nem publicação. Isso só acontece se o usuário pedir, com o `gmk:devops`.
- Não mude requisito, arquitetura nem arquivos que a story não cita. Se algo disso for necessário, pare e pergunte.

## Ao terminar
Responda curto: status final da story, quantas voltas houve, resultado dos testes, o que mudou (arquivos), o que o `qa` registrou como não verificado e o próximo passo, se houver.
