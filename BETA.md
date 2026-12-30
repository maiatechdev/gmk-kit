# Guia do testador beta

Obrigado por testar o GMK Kit. Esta página diz o que você precisa, o que testar, como contar o que deu errado e como remover tudo no fim.

## O que é o beta

O kit e a Ágora estão funcionando, mas ainda foram usados por pouca gente. O que foi verificado e o que não foi:

| Parte | Estado |
|---|---|
| Instalador no Windows com Claude Code | testado de ponta a ponta |
| Instalador no Linux | testado só em ambiente de teste |
| Instalador no macOS | não testado |
| Claude Code (plugin, comandos, hooks, Ágora e chat) | usado de verdade |
| Codex, Cursor, GitHub Copilot, Antigravity, Gemini CLI, OpenCode | só a instalação dos arquivos foi conferida; o uso dos agentes dentro de cada ferramenta não foi testado |
| Node.js | desenvolvido na versão 22; o mínimo declarado é a 18 |

Se você usa uma das ferramentas não testadas, seu relato é o mais valioso.

## O que você precisa

- Node.js 18 ou mais e o Git.
- Uma das ferramentas acima. Para a Ágora e o chat, o Claude Code instalado e com login.
- Um projeto de teste, de preferência não o mais importante. Uma pasta nova com `git init` serve.

## Instalar

Na pasta do projeto:

```bash
npx github:maiatechdev/gmk-kit
```

O assistente pergunta o idioma, o tipo de projeto, as ferramentas, a stack, o modo de trabalho e, no Claude Code, como instalar o plugin. Para instalar sempre a mesma versão, fixe uma tag: `npx github:maiatechdev/gmk-kit#v0.22.1`. O plugin do Claude Code acompanha o ramo principal, então ele pode mudar entre uma sessão e outra; o [registro de mudanças](CHANGELOG.md) diz o que mudou.

## O que testar

Tente fazer o seu trabalho normal com o kit por alguns dias. Se quiser um roteiro curto:

1. Peça uma tarefa pequena a um agente (`/gmk:dev`, `$gmk-dev` ou "use a skill gmk-dev", conforme a ferramenta) e depois a revisão com o QA.
2. No Claude Code, rode `/gmk:ciclo` em uma story pequena.
3. Abra a Ágora (`npx github:maiatechdev/gmk-kit agora .`) e converse com o Logos e com um agente por `@`.
4. Abra o painel Gastos e confira se os números fazem sentido para o seu uso.
5. Se o assistente instalou o bloco no `CLAUDE.md` ou `AGENTS.md`, confira se o texto está certo para o seu projeto.

## Como reportar

Abra uma issue em https://github.com/maiatechdev/gmk-kit/issues e escolha o modelo "Problema no beta". Conte:

- a versão (`package.json` do kit, ou a que o título do instalador mostra), o sistema e a versão do Node;
- a ferramenta de IA e a versão dela;
- o que você fez, o que esperava e o que aconteceu, com a mensagem de erro;
- um print, se ajudar.

**Não cole** conversas, chaves, tokens, e-mails nem o conteúdo de `.env`. Se precisar mostrar um trecho de arquivo do projeto, apague o que for sensível.

## Privacidade

- O kit não envia dados para lugar nenhum e não tem telemetria própria.
- A Ágora escuta só em `127.0.0.1` (o seu computador) e confere a origem de cada requisição.
- Os registros da Ágora ficam em `.gmk/` no projeto e não vão para o Git por padrão.
- O chat da Ágora executa o `claude` do seu computador, com o seu login. O uso entra no seu plano, como no terminal.
- O modo `--otel` guarda só valor, modelo, tipo de token, nome do agente e os 8 primeiros caracteres da sessão, localmente.

Para entender o que o kit faz na sua máquina e o que protege, leia o [SEGURANCA.md](SEGURANCA.md).

## Remover

Para ver o que seria removido, sem apagar nada:

```bash
npx github:maiatechdev/gmk-kit desinstalar
```

Para remover de fato, acrescente `--sim`. Ele tira os agentes, o script do grafo, o bloco do GMK nos arquivos de contexto, as regras que continuam iguais ao modelo e os hooks da Ágora. As suas lições aprovadas ficam em `.gmk/knowledge`; `--tudo` apaga também isso. Se você instalou o plugin do Claude Code para todos os projetos, rode também `claude plugin uninstall gmk@gmk-kit`.
