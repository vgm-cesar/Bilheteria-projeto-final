---
name: escrever-casos
description: Formato dos casos de teste da Bilheteria. Use ao escrever casos ou cenários de teste.
---
1. Um arquivo por área: docs/casos-de-teste/<area>.md.
2. No máximo 10 casos por área. Priorize: caminho feliz, limites (datas e valores) e erros.
3. Cada caso tem: ID (CT-CUP-01, CT-CAN-01), título, regra de origem (página da wiki), pré-condição, passos e resultado esperado com a mensagem e o valor exatos.
4. Use só os eventos, preços, cupons e pedidos da página Dados-de-teste da wiki. Não invente dados.
5. Caso que precisa de outra data: diga na pré-condição o HOJE e crie os pedidos depois de subir a aplicação com essa data.
6. A fonte das regras é a wiki, nunca o código da aplicação.
7. Lacuna na regra? Não escreva o caso: liste a pergunta no fim do arquivo.
