import { test, expect } from '@playwright/test';

// Regras de cancelamento e reembolso (wiki, página Cancelamento-e-reembolso).
// Pedidos do ambiente: #1 Festival de Frevo (2 ingressos, pago), #2 Stand-up (1 ingresso, pago),
// #3 Festival de Frevo (1 ingresso, já cancelado). Um pedido novo recebe o número 4.

test.beforeEach(async ({ request }) => {
  await request.post('/api/reset');
});

test('cancela um pedido dentro do prazo', async ({ request }) => {
  const res = await request.post('/api/pedidos/1/cancelar');
  expect(res.status()).toBe(200);
  const corpo = await res.json();
  expect(corpo.pedido.status).toBe('cancelado');
});

test('não cancela um pedido fora do prazo', async ({ request }) => {
  // O Stand-up é daqui a 4 dias; o prazo é de 7.
  const res = await request.post('/api/pedidos/2/cancelar');
  expect(res.status()).toBe(422);
  expect((await res.json()).erro).toBe('Cancelamento permitido somente até 7 dias antes do evento.');
});

test('reembolsa o valor cheio de um pedido sem cupom', async ({ request }) => {
  const res = await request.post('/api/pedidos/1/cancelar');
  expect((await res.json()).reembolsoCentavos).toBe(16000);
});

test('reembolsa o valor pago, com desconto, de um pedido com cupom', async ({ request }) => {
  const compra = await request.post('/api/pedidos', {
    data: { eventoId: 'festival-de-frevo', quantidade: 2, cupom: 'FREVO10' },
  });
  const pedido = await compra.json();
  const res = await request.post(`/api/pedidos/${pedido.id}/cancelar`);
  expect(res.status()).toBe(200);
  // Pago R$ 144,00 com FREVO10: o reembolso é de R$ 144,00.
  expect((await res.json()).reembolsoCentavos).toBe(14400);
});
