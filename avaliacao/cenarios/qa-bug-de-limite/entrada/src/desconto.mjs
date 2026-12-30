// Calcula o total com desconto de um pedido.
export function totalComDesconto(subtotal) {
  if (subtotal > 100) return Math.round(subtotal * 0.9 * 100) / 100
  return subtotal
}
