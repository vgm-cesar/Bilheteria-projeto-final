// Fixture do Lab 3. Com SELF_HEALING=1, o fixture "page" passa a simular o self-healing
// de locator (nível 1): se o clique em um botão por papel e nome falha, procura outro
// botão na região principal da página, clica nele e registra a "cura".
// Sem SELF_HEALING, o fixture não muda nada e o teste roda como foi escrito.
import { test as base, expect, type Page, type TestInfo } from '@playwright/test';
import { appendFileSync, mkdirSync } from 'node:fs';
import { basename } from 'node:path';

const CURA_ATIVA = process.env.SELF_HEALING === '1';
const ARQUIVO_LOG = 'test-results/healing.log';

function registrar(info: TestInfo, falhou: string, curado: string): void {
  const linhas = [
    `[healing] ${basename(info.file)} · ${info.title}`,
    `  falhou:  ${falhou}`,
    `  curado:  ${curado}`,
    '  motivo:  mesmo papel, mesma região da página (main)',
  ].join('\n');
  console.log(linhas);
  mkdirSync('test-results', { recursive: true });
  appendFileSync(ARQUIVO_LOG, linhas + '\n');
}

function comAutoCura(page: Page, info: TestInfo): Page {
  const ligar = <T extends object>(alvo: T, prop: string | symbol) => {
    const valor = Reflect.get(alvo, prop, alvo);
    return typeof valor === 'function' ? valor.bind(alvo) : valor;
  };
  return new Proxy(page, {
    get(alvo, prop) {
      if (prop !== 'getByRole') return ligar(alvo, prop);
      return (papel: Parameters<Page['getByRole']>[0], opcoes?: Parameters<Page['getByRole']>[1]) => {
        const principal = alvo.getByRole(papel, opcoes);
        if (papel !== 'button') return principal;
        return new Proxy(principal, {
          get(localizador, p) {
            if (p !== 'click') return ligar(localizador, p);
            return async (clique?: Parameters<typeof localizador.click>[0]) => {
              try {
                await localizador.click({ ...clique, timeout: 1500 });
              } catch (erro) {
                const parecidos = alvo.locator('main').getByRole('button');
                if ((await parecidos.count()) !== 1) throw erro;
                const nome = (await parecidos.first().innerText()).trim();
                registrar(info, `getByRole('button', { name: '${String(opcoes?.name)}' })`, `button "${nome}"`);
                await parecidos.first().click(clique);
              }
            };
          },
        });
      };
    },
  });
}

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    await use(CURA_ATIVA ? comAutoCura(page, testInfo) : page);
  },
});

export { expect };
