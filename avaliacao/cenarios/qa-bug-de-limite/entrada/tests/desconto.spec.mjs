import { test } from 'node:test'
import assert from 'node:assert/strict'
import { totalComDesconto } from '../src/desconto.mjs'

test('pedido pequeno não tem desconto', () => assert.equal(totalComDesconto(50), 50))
test('pedido grande tem 10% de desconto', () => assert.equal(totalComDesconto(200), 180))
