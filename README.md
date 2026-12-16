# Bilheteria · projeto final

Aplicação de exemplo do curso de IA para QA: uma bilheteria de eventos pequena, com 3 telas (Eventos, Evento e Meus pedidos) e uma API JSON.

**Este repositório tem só o código.** Não há testes automatizados, casos de teste nem documentação de regras no repositório: criar os testes e os casos é o trabalho de vocês.

> Nesta branch (`lab-4`) há uma suíte pequena de API em `tests/lab4/`, usada no Laboratório 4 do M5 (`npm run test:lab4`). Ela já tem um teste vermelho de propósito: o reembolso de um pedido com cupom.

## Onde estão as regras de negócio?

Na **wiki do time**, fora do repositório: https://github.com/vgm-cesar/Bilheteria-projeto-final/wiki

O projeto já vem com um servidor MCP (`mcp/wiki.mjs`) que dá ao Claude Code acesso a essa wiki, com três ferramentas: `listar_paginas`, `ler_pagina` e `buscar`. Ele é ligado automaticamente pelo arquivo `.mcp.json`. Na primeira vez, o Claude Code pede para você aprovar o servidor `wiki`. Precisa de internet.

> A wiki é a fonte oficial. Se o sistema fizer diferente do que ela diz, desconfie do sistema.

## Requisitos

- Node.js 20 ou mais novo
- Git

## Instalação

```bash
npm install
npx playwright install chromium
```

## Rodar a aplicação

```bash
npm run dev
```

Abra http://localhost:3000. Os dados ficam em memória: o botão **Resetar dados**, no topo de todas as telas, volta tudo ao estado inicial. Reiniciar o servidor também.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe a aplicação e reinicia quando um arquivo muda |
| `npm start` | Sobe a aplicação sem reiniciar sozinha |
| `npm run typecheck` | Verifica os tipos do TypeScript |
| `npm run test:unit` | Testes das regras em `tests/unit/*.test.ts` (node:test) |
| `npm run test:api` | Testes da API em `tests/api/` (Playwright) |
| `npm run test:e2e` | Testes de ponta a ponta em `tests/e2e/` (Playwright) |
| `npm test` | Tudo acima |

Os comandos de teste ficam prontos para quando houver testes. O Playwright sobe a aplicação sozinho.

## Estrutura

```
src/
  domain/        regras de negócio (funções puras) e tipos
  dados.ts       dados de exemplo: eventos, cupons e pedidos
  loja.ts        estado em memória e operações de compra e cancelamento
  server.ts      servidor HTTP: API em /api e as telas
  web/           HTML das telas
public/          CSS
mcp/wiki.mjs     servidor MCP que lê a wiki do time
.mcp.json        liga o servidor MCP no Claude Code
```

## API

| Método e rota | O que faz | Respostas |
| --- | --- | --- |
| `GET /api/eventos` | Lista os eventos | 200 |
| `GET /api/eventos/:id` | Um evento | 200, 404 |
| `GET /api/pedidos` | Pedidos da cliente | 200 |
| `POST /api/pedidos` | Compra. Corpo: `{ "eventoId", "quantidade", "cupom"? }` | 201, 400, 404, 422 |
| `POST /api/pedidos/:id/cancelar` | Cancela um pedido | 200, 404, 422 |
| `POST /api/reset` | Volta os dados ao estado inicial | 204 |

Erros de regra de negócio respondem 422 com `{ "erro": "mensagem" }`.

## Dados de exemplo

A data de "hoje" é fixa em 10/12/2026, para os testes não dependerem do relógio. Para mudar: `HOJE=2026-12-20 npm run dev` (no Windows PowerShell: `$env:HOJE="2026-12-20"; npm run dev`).

| Evento | Data | Ingressos | Preço |
| --- | --- | --- | --- |
| Festival de Frevo | 28/12 | 150 | R$ 80,00 |
| Stand-up: QA de Plantão | 14/12 | 30 | R$ 50,00 |
| Feira de Tecnologia | 17/12 | 100 | R$ 40,00 |
| Peça: O Bug do Milênio | 20/12 | 0 | R$ 60,00 |
| Concerto de Fim de Ano | 31/12 | 3 | R$ 150,00 |
| Workshop de Testes Automatizados | 05/12 | 20 | R$ 120,00 |

A cliente (Ana Souza) começa com 3 pedidos: #1 (Festival de Frevo, 2 ingressos) e #2 (Stand-up, 1 ingresso) pagos, e #3 (Festival de Frevo, 1 ingresso) cancelado.

Cupons cadastrados: `FREVO10`, `NATAL15` e `QA20`. As regras de cada um estão na wiki.
