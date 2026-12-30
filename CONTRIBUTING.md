# Como contribuir

Obrigado por querer ajudar. Este guia é curto de propósito.

## Rodar o kit e os testes

Você precisa do Node.js 18 ou mais e do Git. O kit não tem dependências de execução, então não há `npm install` para testar:

```bash
git clone https://github.com/maiatechdev/gmk-kit.git
cd gmk-kit
npm test
```

`npm test` roda a suíte automática (`node --test`, o executor nativo do Node, sem pacotes extras). Cada teste trabalha em pastas temporárias e não toca no seu projeto. O CI roda a mesma suíte em Windows, Linux e macOS, com Node 18 e 22.

Para rodar o instalador do código que você está editando: `node bin/instalar.mjs /caminho/do/projeto-de-teste`.

## Avaliar os agentes (com custo)

`npm run avaliar` roda três cenários com defeito plantado contra os agentes atuais usando o `claude` instalado e logado. Ele **chama o modelo e gasta**, por isso não faz parte do `npm test`; o custo medido aparece no fim. Exemplo: `npm run avaliar -- --cenario=qa-bug-de-limite --repeticoes=3`. Os gabaritos ficam em `avaliacao/gabaritos/` e nunca vão para a pasta do agente. Ao mudar uma ficha, rode antes e depois e compare.

## Gerar a Ágora (só se mexer no escritório 3D)

O escritório 3D vem já empacotado. Só quem muda `agora/` precisa das dependências de desenvolvimento (`three` e `esbuild`):

```bash
npm install
npm run build:agora
```

O `package-lock.json` não é versionado: o pacote publicado não tem dependências de execução, e as duas de desenvolvimento servem só para gerar esse arquivo. Se a versão delas mudar o resultado, o diff do arquivo gerado mostra.

## Regras do projeto

- Todo comportamento novo ou corrigido leva teste em `test/`, em pastas temporárias, sem dependência nova.
- Mudou algo que o usuário percebe? Atualize o `README.md`, o `BETA.md` (se afetar o beta) e o `CHANGELOG.md` na mesma mudança.
- Instalações antigas precisam continuar funcionando: bloco entre marcadores, `.agents/skills/gmk-*`, `.gmk/knowledge`, comandos e opções atuais.
- Textos e comentários em português do Brasil, no estilo do projeto. Sem travessões.
- Não inclua código, dados ou detalhes de sistemas de terceiros. Credenciais nunca, nem de teste.

## Propor uma lição para o grafo

As lições são práticas curtas, ligadas a papéis e tecnologias. Para propor uma:

```bash
node plugins/gmk/scripts/grafo.mjs nova "Título da lição" --papeis=dev,qa --stack=node --fazer="o que fazer" --verificar="como conferir"
```

Isso cria `licao-NNNN.md` como **candidata**, sem sobrescrever nenhuma. Abra um pull request com esse arquivo e diga de onde veio a prática (um erro real, uma revisão). A aprovação (`status: aprovada`) é decisão do mantenedor; os agentes só leem as aprovadas.

## Reportar um problema

Use o modelo "Problema no beta" nas issues. Para falhas de segurança, veja o [SECURITY.md](SECURITY.md).
