// Cliente da loja.
export function novoCliente(nome, cadastradoEm, pedidos = 0) {
  return { nome, cadastradoEm, pedidos }
}
