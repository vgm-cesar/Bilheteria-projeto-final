import { test, expect } from '@playwright/test';

// Regras de cupom (wiki, página Cupons). Dados do ambiente: wiki, página Dados-de-teste.

test.beforeEach(async ({ request }) => {
  await request.post('/api/reset');
});

test('compra com FREVO10 aplica 10% de desconto', async ({ request }) => {
  const res = await request.post('/api/pedidos', {
    data: { eventoId: 'festival-de-frevo', quantidade: 2, cupom: 'FREVO10' },
  });
  expect(res.status()).toBe(201);
  const pedido = await res.json();
  expect(pedido.totalCentavos).toBe(14400);
});

test('compra sem cupom cobra o valor cheio', async ({ request }) => {
  const res = await request.post('/api/pedidos', {
    data: { eventoId: 'festival-de-frevo', quantidade: 2 },
  });
  expect(res.status()).toBe(201);
  const pedido = await res.json();
  expect(pedido.totalCentavos).toBe(16000);
});

test('cupom que não existe é recusado', async ({ request }) => {
  const res = await request.post('/api/pedidos', {
    data: { eventoId: 'festival-de-frevo', quantidade: 1, cupom: 'NAOEXISTE' },
  });
  expect(res.status()).toBe(422);
  expect((await res.json()).erro).toBe('Cupom inválido.');
});

test('cupom vencido é recusado', async ({ request }) => {
  const res = await request.post('/api/pedidos', {
    data: { eventoId: 'festival-de-frevo', quantidade: 1, cupom: 'QA20' },
  });
  expect(res.status()).toBe(422);
  expect((await res.json()).erro).toBe('Cupom vencido.');
});
