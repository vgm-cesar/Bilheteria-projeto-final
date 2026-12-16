---
name: automatizar-caso
description: Transforma um caso de teste de docs/casos-de-teste em teste automatizado com Playwright. Use ao automatizar um caso, na API ou na tela.
---
1. Leia o caso e a regra de origem na wiki.
2. API vai em tests/api; tela vai em tests/e2e.
3. Na tela, explore a página no navegador antes de escrever.
4. Use os page objects de tests/pages; crie o método se faltar.
5. Rode o teste e leia a falha.
6. Ajuste até passar ou até achar um bug.

Nunca: tirar o valor esperado do código, corrigir a aplicação ou afrouxar o expect para passar.
Teste vermelho por bug: pare e registre o achado com a skill registrar-achado (caso, esperado, recebido).
