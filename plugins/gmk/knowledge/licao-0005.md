---
id: licao-0005
tipo: licao
status: candidata
papeis: [arquiteto, qa]
stack: []
origem: regras de trabalho, projeto privado
---
# Consulta sem o setor deve falhar

Em sistema com vários setores ou clientes, filtro esquecido vaza dados.
**Fazer:** filtro central, contexto vindo da sessão. **Verificar:** teste de isolamento para cada rota ou evento novo.
