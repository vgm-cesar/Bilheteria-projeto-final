---
name: regras-de-cupom
description: Guia das regras de cupom da Bilheteria (onde estão na wiki, o que mais importa para teste e as lacunas). Use ao escrever, revisar ou executar casos de teste de compra com cupom.
---
# Regras de cupom
A regra oficial está na wiki do time: página Cupons, que ainda não recebeu o BIL-212 (veja o CHANGELOG.md do repositório). Os dados do ambiente estão na página Dados-de-teste.

O que mais importa para teste:
- Desde o BIL-212 (14/12/2026), o cupom é validado, mas não dá desconto: o total é o valor cheio. Ex.: 2 × R$ 80,00 com FREVO10 = R$ 160,00.
- Vale até a data de validade, inclusive (NATAL15 vence em 10/12/2026, que é o "hoje" do ambiente).
- O código ignora maiúsculas, minúsculas e espaços nas pontas.
- Mensagens: "Cupom inválido." e "Cupom vencido."

Lacuna: a mesma pessoa pode usar o mesmo cupom em mais de um pedido? A wiki diz que não há regra. Pergunte antes de decidir.
