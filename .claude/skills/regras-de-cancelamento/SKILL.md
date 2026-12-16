---
name: regras-de-cancelamento
description: Guia das regras de cancelamento e reembolso da Bilheteria (onde estão na wiki, o que mais importa para teste e as lacunas). Use ao escrever, revisar ou executar casos de teste de cancelamento.
---
# Regras de cancelamento
A regra oficial está na wiki do time: página Cancelamento-e-reembolso. Consulte sempre (ler_pagina) antes de escrever ou revisar um caso. Os dados do ambiente estão na página Dados-de-teste.

O que mais importa para teste:
- Cancelamento até 7 dias antes do evento. A Feira de Tecnologia está a exatamente 7 dias; o Stand-up, a 4.
- O reembolso devolve o valor pago. Desde o BIL-212, o cupom não dá desconto: pago R$ 160,00 com FREVO10, reembolso de R$ 160,00.
- Os ingressos voltam a ficar disponíveis.
- Mensagens: "Cancelamento permitido somente até 7 dias antes do evento." e "Este pedido já está cancelado."

Lacuna: cancelar só parte dos ingressos de um pedido não está na wiki. Pergunte antes de decidir.
