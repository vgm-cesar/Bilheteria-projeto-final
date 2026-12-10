---
name: executar-caso
description: Passo a passo para executar os casos de teste da Bilheteria na API e relatar o resultado. Use ao executar ou rodar casos de teste.
---
1. Confira se a aplicação está no ar (GET /api/eventos). Se não estiver, peça para subir com npm run dev.
2. Antes de cada caso, volte ao estado inicial com POST /api/reset.
3. Siga os passos do caso pela API, com os dados da página Dados-de-teste da wiki. Caso que pede outra data: deixe para o fim e avise que a aplicação precisa ser reiniciada com HOJE.
4. Compare com o resultado esperado, valor por valor e mensagem por mensagem. A API devolve valores em centavos; as mensagens de sucesso só aparecem nas telas.
5. Não corrija nada: nem o caso, nem a aplicação.
6. Termine com uma tabela: caso, esperado, obtido e passou, falhou ou não rodou.
7. Algum caso falhou? Registre cada defeito com a skill registrar-achado.
