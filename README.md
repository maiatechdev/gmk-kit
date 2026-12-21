<p align="center">
  <img src="assets/banner.svg" alt="GMK Kit: dez agentes de produto e desenvolvimento para o Claude Code" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-e0b15a" alt="Licença MIT">
  <img src="https://img.shields.io/badge/Claude%20Code-plugin-5fc4b8" alt="Plugin do Claude Code">
  <img src="https://img.shields.io/badge/vers%C3%A3o-0.5.2-181f35" alt="Versão 0.5.2">
  <img src="https://img.shields.io/badge/idioma-pt--BR-181f35" alt="Em português">
</p>

<p align="center">
  <b>Um time completo, com papéis claros, um ciclo de entrega e uma memória de boas práticas.</b><br>
  <a href="#instalação">Instalação</a> ·
  <a href="#o-time">O time</a> ·
  <a href="#como-o-trabalho-anda">Fluxo</a> ·
  <a href="#grafo-de-práticas">Grafo</a> ·
  <a href="#skills">Skills</a>
</p>

---

## Por que existe

Pedir tudo a um único assistente mistura decisão de produto, código e revisão na mesma conversa. No GMK Kit cada papel tem o que é seu, o que **não** é seu, seus comandos e para quem passar o trabalho. Quem escreve a story não é quem a valida, e quem implementa não é quem aprova.

## Instalação

Você precisa do [Claude Code](https://docs.claude.com/en/docs/claude-code/overview), do Git e do Node.js.

```bash
claude plugin marketplace add maiatechdev/gmk-kit
claude plugin install gmk@gmk-kit
```

Reinicie o Claude Code e comece:

```text
/gmk:sm *rascunhar  quero uma lista de tarefas com criar, concluir e excluir
```

> A instalação traz junto a `taste-skill` (mais de 100 MB) e a `impeccable`, que tem hooks próprios e baixa um executável na primeira execução.

## O time

<p align="center">
  <img src="assets/agentes.svg" alt="Os dez agentes: Sócrates (analista), Platão (PM), Aristóteles (PO), Zenão (SM), Pitágoras (arquiteto), Kepler (dados), Epicuro (UX), Arquimedes (dev), Galileu (QA) e Heráclito (DevOps)" width="100%">
</p>

| Comando | Nome | Papel | Exemplo |
|---|---|---|---|
| `/gmk:analista` | Sócrates | Pesquisar e descobrir | `*ajuda` |
| `/gmk:pm` | Platão | Definir produto, PRD e epics | `*ajuda` |
| `/gmk:po` | Aristóteles | Validar story e cuidar do backlog | `*ajuda` |
| `/gmk:sm` | Zenão | Escrever a story | `*rascunhar` |
| `/gmk:arquiteto` | Pitágoras | Desenhar a arquitetura | `*ajuda` |
| `/gmk:dados` | Kepler | Modelar e operar dados | `*ajuda` |
| `/gmk:ux` | Epicuro | Desenhar a experiência | `*tokens` |
| `/gmk:dev` | Arquimedes | Implementar uma story | `*desenvolver 1.2` |
| `/gmk:qa` | Galileu | Revisar e emitir o veredito | `*revisar 1.2` |
| `/gmk:devops` | Heráclito | Publicar com autorização | `*ajuda` |

`*ajuda` mostra os comandos de cada agente.

## Como o trabalho anda

<p align="center">
  <img src="assets/ciclo.svg" alt="Fluxo: analista, PM e arquiteto planejam; SM, PO, dev, QA e DevOps entregam uma story por vez" width="100%">
</p>

Pedido pequeno pode começar direto no `sm`. A story passa por `Draft` → `Ready` → `InProgress` → `InReview` → `Done`, e o `qa` a devolve para `InProgress` quando há o que corrigir.

Um hook pede sua confirmação antes de `git push`, criação ou merge de PR e release.

## Grafo de práticas

<p align="center">
  <img src="assets/grafo.svg" alt="Ciclo das lições: trabalho, lição candidata, aprovada por você, consultada pelos agentes" width="100%">
</p>

Cada lição é um arquivo Markdown ligado a papéis e tecnologias. **Os agentes só leem as aprovadas**, e todas começam como candidatas. Quem decide o que vira regra é você.

<p align="center">
  <img src="assets/terminal.svg" alt="Saída do comando que lista as nove lições iniciais" width="70%">
</p>

Na raiz de um clone deste repositório:

```bash
node plugins/gmk/scripts/grafo.mjs listar
node plugins/gmk/scripts/grafo.mjs aprovar licao-0001
node plugins/gmk/scripts/grafo.mjs compilar
```

O Claude Code usa uma cópia do plugin: aprove antes de instalar, ou atualize o plugin depois.

## Skills

| Skill | Para quê | Origem |
|---|---|---|
| `startup-founder` | visão de CEO, do problema à venda | incluída |
| `frontend-design` | componentes e direção visual | [anthropics/skills](https://github.com/anthropics/skills), Apache-2.0 |
| `impeccable` | design e auditoria de interfaces | [pbakaus/impeccable](https://github.com/pbakaus/impeccable), Apache-2.0 |
| `taste-skill` | páginas sem cara de template | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill), MIT |

## Testar sem instalar

```bash
git clone https://github.com/maiatechdev/gmk-kit
cd gmk-kit
claude --plugin-dir ./plugins/gmk
```

Nesse modo as dependências (`impeccable` e `taste-skill`) não são instaladas.

## Estado do projeto

Versão inicial. Ideias, problemas e sugestões de lições são bem-vindos nas issues.

## Créditos e licença

Os papéis, o ciclo de story e os critérios de validação e QA foram inspirados no [Synkra AIOS](https://github.com/SynkraAI/aiox-core) (MIT). O texto dos agentes foi escrito do zero. Detalhes em [NOTICE](NOTICE).

[MIT](LICENSE) © 2026 Andrey Gabriel Maia
