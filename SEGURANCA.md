# Segurança

Este documento diz o que o GMK Kit faz no seu computador, o que protege e o que ainda é risco. Foi revisado antes do beta; se você achar algo, abra uma issue ou escreva ao mantenedor antes de divulgar.

## O que roda e onde

- **Servidor da Ágora:** escuta só em `127.0.0.1`. Toda requisição precisa ter o `Host` do próprio servidor, o que barra páginas externas que apontem para o seu computador (DNS rebinding).
- **Ações que mudam algo** (decidir permissão, aprovar lição, trocar modo ou modelo, conversar, parar): exigem um token gerado a cada execução, entregue só à página da Ágora, e, quando o navegador manda `Origin`, ele precisa ser o do próprio servidor.
- **Eventos dos hooks e pedidos de permissão:** só aceitam requisições sem `Origin`, ou seja, de programas locais e não de sites.
- **Chat:** executa o `claude` do seu computador na pasta do projeto. O texto da conversa vai pela entrada padrão, nunca na linha de comando, e o modo de permissão é sempre fixado (nunca herda um modo que libera tudo).
- **Aprovar permissão pela tela:** é opcional (`--aprovar`). Só o seu clique aprova. O modo Automático vale só para o chat e só para ações que não parecem arriscadas; remoção, `sudo`, `kill` e similares sempre voltam para a sua decisão.
- **Hooks do projeto:** nunca bloqueiam o Claude por falha própria; os guardas de caminho e de segredos só recusam o que está declarado.
- **Gravação:** a Ágora registra em `.gmk/` do projeto. Não guarda o texto das conversas dos leitores de gastos; o receptor OTel guarda só valor, modelo, tipo de token, nome do agente e 8 caracteres da sessão.
- **Scripts do projeto:** a Ágora nunca executa scripts do projeto observado. Para o grafo ela usa o `grafo.mjs` do próprio kit e só lê os dados de `.gmk/knowledge`.
- **Rede:** o kit não faz chamadas de saída próprias nem tem telemetria. O que sai é o tráfego normal da ferramenta de IA que você usa.

## Riscos que continuam

1. **Programas locais podem forjar eventos.** Qualquer processo seu rodando na máquina pode enviar eventos falsos ou pedidos de permissão à Ágora. O pior efeito é poluir a tela ou criar um pedido pendente; ele não consegue aprová-lo, porque a aprovação exige o token da página.
2. **Quem abre a página da Ágora recebe o token.** Se outra pessoa usa o mesmo computador e a mesma conta, ela pode abrir a página. Não exponha a porta por túnel ou encaminhamento.
3. **Injeção de prompt.** Um arquivo, página ou resposta de ferramenta com instruções ocultas pode induzir o agente a pedir uma ação. Por isso as ações arriscadas passam pela sua decisão. Leia o pedido na tela antes de aprovar, principalmente quando ele vier cortado (pedidos cortados não podem ser aprovados pela tela).
4. **Skills de terceiros (opcionais).** O instalador oferece `impeccable` e `taste-skill`, que são de outros autores e rodam como qualquer skill no seu Claude Code. A `taste-skill` passa de 100 MB e a `impeccable` tem hooks próprios e baixa um executável na primeira execução. O instalador explica isso antes de perguntar, e você pode recusar com `--design=nenhuma`. Elas não vêm mais como dependência obrigatória do plugin `gmk`.
5. **Instalação via `npx` direto do GitHub.** Você executa o código do repositório. Para testar uma versão conhecida, fixe a tag (`#v0.24.1`) e leia o código se for um ambiente sensível.
6. **As rotas de leitura da Ágora não usam token.** Qualquer programa ou pessoa no mesmo computador que abra `127.0.0.1` na porta da Ágora lê o que ela mostra (eventos, gastos, lições). O token protege só as ações que mudam algo, e a própria página o entrega a quem a abre, então exigi-lo na leitura não protegeria nada. Não deixe a Ágora aberta em computador compartilhado.

## Como reportar

Para algo que possa ser explorado, não abra issue pública com os detalhes. Escreva primeiro ao mantenedor pelo perfil do GitHub.
