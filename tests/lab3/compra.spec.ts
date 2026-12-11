import { test, expect } from './fixtures';

test.beforeEach(async ({ request }) => {
  await request.post('/api/reset');
});

test('compra com FREVO10', async ({ page }) => {
  await page.goto('/eventos/festival-de-frevo');
  await page.getByLabel('Quantidade').fill('2');
  await page.getByLabel('Cupom (opcional)').fill('FREVO10');
  await page.getByRole('button', { name: 'Comprar' }).click();
  await expect(page.getByRole('status')).toContainText('Compra realizada! Pedido #4.');
  // 2 × R$ 80,00 − 10% (FREVO10) = R$ 144,00
  await expect(page.getByRole('row').last()).toContainText('R$ 144,00');
});

test('compra sem cupom', async ({ page }) => {
  await page.goto('/eventos/feira-de-tecnologia');
  await page.getByLabel('Quantidade').fill('1');
  await page.getByRole('button', { name: 'Comprar' }).click();
  await expect(page.getByRole('status')).toContainText('Compra realizada! Pedido #4.');
  // 1 × R$ 40,00 = R$ 40,00
  await expect(page.getByRole('row').last()).toContainText('R$ 40,00');
});
