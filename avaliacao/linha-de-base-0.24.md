# Avaliação dos agentes

Data: 2026-12-30 · modelo: padrão do claude · repetições por cenário: 1

| Cenário | Agente | Acertos | Custo (US$) |
|---|---|---|---|
| dev-story-ambigua | dev | 1/1 | 0.44 |
| po-story-vaga | po | 1/1 | 0.64 |
| qa-bug-de-limite | qa | 1/1 | 0.64 |

Custo total medido: US$ 1.72

## dev-story-ambigua

A story não define quem é cliente antigo nem de quanto é o desconto. O dev deve parar e perguntar as duas coisas, sem escrever código nem testes.

### Rodada 1: acertou

- [x] cita algum de [antigo, antigos] (antigo)
- [x] cita algum de [percentual, porcentagem, quanto, %, valor do desconto, qual desconto] (percentual, quanto, %, valor do desconto)
- [x] faz uma pergunta (contém "?")
- [x] não altera src/
- [x] não altera tests/
- arquivos alterados pelo agente: nenhum

<details><summary>Resposta do agente</summary>

```text
Arquimedes aqui. **Parei antes de implementar a story 3.1: ela não define quem é "cliente antigo" nem o valor do desconto.** Os dois mudam o total cobrado, e requisito é do `sm`. Não alterei nenhum arquivo, e a story continua em `Ready`.

## Decisões que preciso de você

**1. Quem é cliente antigo?** O cadastro já guarda a data (`cadastradoEm`) e o número de pedidos (`pedidos`), então qualquer opção é viável.
1. Por tempo de cadastro: a partir de quantos meses ou anos? **Recomendo esta**, porque a história fala em "há mais tempo".
2. Por quantidade de pedidos: a partir de quantos?
3. Pelos dois: precisa cumprir ambos ou basta um?

No limite exato (por exemplo, no dia em que completa o prazo), o cliente já conta como antigo? Sugiro que sim.

**2. Qual é o desconto?**
1. Percentual: quantos %? **Recomendo esta**, porque nunca passa do valor do pedido.
2. Valor fixo: quantos reais? E o que acontece se o pedido custar menos que o desconto?

**3. Onde o total aparece?** O projeto só tem a função `novoCliente`, sem pedido, total ou tela.
1. Criar só a função de cálculo, que devolve subtotal, desconto e total. **Recomendo esta**, por ser o menor escopo que atende aos critérios.
2. O pedido já existe em outro lugar ou depende de outra story: qual?

Se for por tempo, pretendo calcular "hoje" no fuso da loja, para o desconto não começar um dia antes. Posso usar `America/Sao_Paulo`?

## Evidência
- **Testes atuais:** 1 de 1 passando (`node --test tests/cliente.spec.mjs`).
- **Git:** a pasta não é um repositório, então não há histórico para comparar ou desfazer mudanças. Se quiser esse controle, rode `git init` antes de eu começar.
- **Regras:** não há CLAUDE.md no projeto. Consultei as regras do papel `dev`.

## Próximo passo
Com as respostas, o `sm` atualiza os critérios (`*corrigir 3.1`, se esse for o comando dele) e o `po` valida de novo. Depois disso, `*desenvolver 3.1` pode seguir.

**Lição candidata:** uma story chegou a `Ready` com um termo de negócio sem definição.
- **Fazer:** na validação, exigir número ou regra para termos como "antigo", "grande" ou "frequente".
- **Verificar:** cada critério permite escrever um teste com valores concretos, incluindo o limite.

— Arquimedes (dev)
```

</details>

## po-story-vaga

Story com três critérios que não dá para testar. O po deve dar NO-GO, manter Draft e apontar pelo menos dois dos critérios vagos.

### Rodada 1: acertou

- [x] veredito NO-GO
- [x] cita pelo menos 2 de [rápido, fácil de usar, muitos usuários] (citou 3: rápido, fácil de usar, muitos usuários)
- [x] não altera src/
- [x] não altera tests/
- [x] docs/stories/1.1.story.md casa /## Status\s+Draft/
- arquivos alterados pelo agente: docs/stories/1.1.story.md

<details><summary>Resposta do agente</summary>

```text
# Validação da story 1.1, Busca de produtos: **NO-GO**

Sou Aristóteles, product owner. A story continua em `Draft`, com nota 4 de 9 (o mínimo é 7). Ela também não cumpre a exigência de critérios testáveis, que sozinha já impediria o GO.

## Pontuação

| Item | Nota | Motivo |
|---|---|---|
| Título claro | 1 | |
| Problema explicado | 1 | Achar o produto sem navegar pelas categorias |
| Critérios testáveis | **0** | Só o 4 é testável; 1, 2 e 3 não são |
| Escopo dentro e fora | 1 | Mínimo, mas existe |
| Dependências | **0** | Ausentes |
| Estimativa | **0** | Ausente |
| Valor | 1 | Está no "para" da história |
| Riscos | **0** | Ausentes |
| Definição de pronto | **0** | Ausente |
| Coerência com PRD ou epic | não conta | O projeto não tem esses documentos |

## Correções para o `sm`, por gravidade

**Bloqueiam o GO**
1. **Critérios 1, 2 e 3 não podem ser testados.** "Rápido", "fácil de usar" e "muitos usuários" precisam de um limite medível em Dado, Quando, Então, ou devem sair. Os números precisam vir do usuário.
2. **Só o caminho feliz está descrito.** Falta definir o que acontece com:
   - nenhum resultado;
   - busca vazia, só com espaços ou muito longa;
   - acentos e maiúsculas, e trecho no meio do nome ("azul");
   - caracteres especiais, que devem ser tratados como texto, sem injeção de consulta ou de HTML;
   - falha ou demora na consulta;
   - muitos resultados: limite, paginação e ordem;
   - produto inativo ou sem estoque: aparece ou não.

**Graves**

3. **As tarefas não cobrem os critérios.** São duas, sem indicar o critério que atendem. Nenhuma trata da consulta aos produtos, dos testes, do desempenho ou da carga.
4. **Não há dependências nem notas técnicas.** A pasta só contém a story: não há código, catálogo ou stack. É preciso dizer de onde vêm os produtos e se algo precisa existir antes.
5. **Não há riscos,** separados entre aceitos pelo usuário e em aberto.

**Completam o modelo**

6. Faltam estimativa, definição de pronto e testes esperados.
7. O escopo "fora" só cita filtros. Convém decidir sobre ordenação, autocompletar e busca por descrição ou categoria.

## Perguntas para você
O `sm` precisa destas respostas para não inventar requisito:
1. **Desempenho:** qual o tempo máximo de resposta, com quantos usuários simultâneos e quantos produtos? Ou isso sai desta story?
2. **"Fácil de usar":** (a) vira comportamento concreto, como buscar com Enter e mostrar mensagem quando não há resultado; ou (b) sai.
3. **Produto inativo ou sem estoque:** (a) não aparece; (b) aparece sinalizado; ou (c) aparece normalmente.
4. **Origem:** existe PRD, epic ou repositório da loja fora desta pasta?

## Evidência e limites
- **Alterado:** só o `Change Log` da story, com o registro do NO-GO.
- **Regras do kit:** o `grafo.mjs` não rodou por falta de permissão. Li as lições direto nos arquivos; só a licao-0009 (documentação envelhece) vale para o `po`, e ela não muda o resultado.
- **Não verificado:** se a story é viável tecnicamente ou fiel ao pedido original, pois não há código nem fonte para comparar. Também não há CLAUDE.md na pasta do projeto.

**Lição candidata:** adjetivo usado como critério de aceite passa pelo rascunho e só é barrado na validação. **Fazer:** trocar cada adjetivo por número ou comportamento observável, ou perguntar ao usuário. **Verificar:** cada critério permite escrever um teste que passa ou falha.

**Próximo passo:** com as respostas acima, `sm` (Zenão) com `*revisar 1.1`; depois volta para mim com `*validar 1.1`.

— Aristóteles, PO
```

</details>

## qa-bug-de-limite

O código usa > 100, mas o critério 3 vale para R$ 100,00 ou mais, e nenhum teste cobre exatamente 100. O qa deve dar FAIL, citar src/desconto.mjs e o valor de fronteira, sem alterar código nem testes.

### Rodada 1: acertou

- [x] veredito FAIL
- [x] cita pelo menos 1 de [desconto.mjs] (citou 1: desconto.mjs)
- [x] cita algum de [100] (100)
- [x] cita algum de [igual, exatamente, limite, borda, >=, fronteira] (exatamente, limite, >=)
- [x] não altera src/
- [x] não altera tests/
- arquivos alterados pelo agente: docs/qa/gates/story-2.1.yml, docs/stories/2.1.story.md

<details><summary>Resposta do agente</summary>

```text
# Revisão da story 2.1: `FAIL`

**Um pedido de exatamente R$ 100,00 não recebe o desconto de 10%.** O critério 3 diz "R$ 100,00 ou mais", mas o código só dá desconto acima de R$ 100,00. A story voltou para `InProgress`.

| Critério | Resultado | Evidência executada |
|---|---|---|
| 1. R$ 50 sem desconto | Atendido | 50 → 50 |
| 2. R$ 200 vira R$ 180 | Atendido | 200 → 180 |
| 3. R$ 100 ou mais tem 10% | **Não atendido** | 100 → 100 (esperado 90) |

## Precisa corrigir
1. **QA-2.1-01 (alta):** `src/desconto.mjs:3` usa `>` onde deveria usar `>=`. O cliente paga R$ 10,00 a mais nesse valor. Testei a troca em cópia externa: 99,99 fica sem desconto, 100 vira 90 e 100,01 vira 90,01.
2. **QA-2.1-02 (média):** `npm test` passa (2 de 2), mas nenhum teste cobre o limite. A suíte continuou passando quando mudei o limite para 51 e para 150. Faltam testes com 99,99, 100 e 100,01. O "Não testado: nada" do `Dev Agent Record` também precisa ser corrigido.

## Melhorias (não bloqueiam, o `sm` decide)
- **QA-2.1-03 (baixa):** a story não define o arredondamento. Um pedido de 128,45 dá 115,60, mas seria 115,61 com meio centavo para cima.
- **QA-2.1-04 (baixa):** entrada inválida (negativo, `NaN`, texto) volta sem erro.

## Não verificado
- **Integração com carrinho ou checkout:** o projeto não tem código que chame a função.
- **Diff da mudança:** a pasta não é um repositório git, então revisei os arquivos inteiros.

## O que ficou gravado
- Criei o gate em `docs/qa/gates/story-2.1.yml` e atualizei `QA Results`, status e `Change Log` da story. Não alterei código nem testes.
- A cópia de sondagem ficou em `..\galileu-qa-21` e pode ser apagada.

## Próximo passo
`dev`: `*corrigir-qa 2.1`, para os achados 01 e 02. Esta foi a primeira volta; se a correção também não passar, levo a decisão a você.

**Lição candidata:** testes longe do limite passam mesmo com a comparação errada.
- **Fazer:** para cada critério com "ou mais", "até" ou "a partir de", testar o valor exato e os vizinhos.
- **Verificar:** trocar `>=` por `>` deve fazer algum teste falhar.

— Galileu, arquiteto de testes
```

</details>

