import { test } from 'node:test'
import assert from 'node:assert/strict'
import { novoCliente } from '../src/cliente.mjs'

test('cria o cliente', () => assert.equal(novoCliente('Ana', '2020-01-01').nome, 'Ana'))
