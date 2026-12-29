---
paths:
  - "**/.env"
  - "**/.env.*"
  - "**/*.pem"
  - "**/*.key"
  - "**/secrets/**"
  - "**/credentials*"
---
# Segredos

- Não abra, copie nem mostre o conteúdo destes arquivos, nem em resumo. Trabalhe só com os nomes das variáveis.
- Nunca grave senha, chave ou token em código, teste, documento, log ou mensagem de commit.
- Se precisar de um valor para testar, use um valor falso criado para o teste.
- Se uma tarefa exigir ler ou alterar um segredo, pare e peça ao usuário.
