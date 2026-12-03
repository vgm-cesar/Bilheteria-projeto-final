// Regras de negócio da Bilheteria.
// Funções puras: recebem tudo o que precisam e não acessam dados nem relógio.

import type { Cupom, Evento, Pedido, Resultado } from './tipos';

export const LIMITE_POR_PESSOA = 4;
export const PRAZO_CANCELAMENTO_DIAS = 7;

export const MENSAGENS = {
  quantidadeInvalida: 'Quantidade inválida.',
  vendasEncerradas: 'Vendas encerradas para este evento.',
  esgotado: 'Ingressos esgotados.',
  insuficientes: (restantes: number) => `Ingressos insuficientes. Restam ${restantes}.`,
  limite: (jaTem: number) =>
    `Limite de ${LIMITE_POR_PESSOA} ingressos por pessoa neste evento. Você já tem ${jaTem}.`,
  cupomInvalido: 'Cupom inválido.',
  cupomVencido: 'Cupom vencido.',
  pedidoJaCancelado: 'Este pedido já está cancelado.',
  prazoCancelamento: `Cancelamento permitido somente até ${PRAZO_CANCELAMENTO_DIAS} dias antes do evento.`,
} as const;

/** Diferença em dias entre duas datas AAAA-MM-DD (b - a). */
export function diasEntre(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/** As vendas fecham no dia do evento. */
export function vendasAbertas(evento: Evento, hoje: string): boolean {
  return diasEntre(hoje, evento.data) > 0;
}

/** Ingressos que o usuário já tem para o evento. Pedidos cancelados não contam. */
export function ingressosDoUsuario(pedidos: Pedido[], usuarioId: string, eventoId: string): number {
  return pedidos
    .filter((p) => p.usuarioId === usuarioId && p.eventoId === eventoId && p.status === 'pago')
    .reduce((soma, p) => soma + p.quantidade, 0);
}

/** O código do cupom não diferencia maiúsculas de minúsculas e ignora espaços nas pontas. */
export function normalizarCupom(codigo: string | null | undefined): string | null {
  const limpo = (codigo ?? '').trim().toUpperCase();
  return limpo === '' ? null : limpo;
}

export function validarCupom(codigo: string | null, cupons: Cupom[], hoje: string): Resultado<Cupom | null> {
  if (codigo === null) return { ok: true, valor: null };
  const cupom = cupons.find((c) => c.codigo === codigo);
  if (!cupom) return { ok: false, erro: MENSAGENS.cupomInvalido };
  if (diasEntre(cupom.validoAte, hoje) > 0) return { ok: false, erro: MENSAGENS.cupomVencido };
  return { ok: true, valor: cupom };
}

/** Total em centavos, com o desconto do cupom arredondado para o centavo mais próximo. */
export function calcularTotal(precoCentavos: number, quantidade: number, cupom: Cupom | null): number {
  const bruto = precoCentavos * quantidade;
  if (!cupom) return bruto;
  return Math.round(bruto * (1 - cupom.descontoPercentual / 100));
}

export type PedidoDeCompra = {
  evento: Evento;
  usuarioId: string;
  quantidade: number;
  cupom: string | null;
};

export type CompraValidada = { quantidade: number; cupom: Cupom | null; totalCentavos: number };

/**
 * Valida uma compra. A ordem das verificações é:
 * quantidade, vendas encerradas, disponibilidade, limite por pessoa e cupom.
 */
export function validarCompra(
  pedido: PedidoDeCompra,
  pedidosExistentes: Pedido[],
  cupons: Cupom[],
  hoje: string,
): Resultado<CompraValidada> {
  const { evento, usuarioId, quantidade } = pedido;

  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > LIMITE_POR_PESSOA) {
    return { ok: false, erro: MENSAGENS.quantidadeInvalida };
  }
  if (!vendasAbertas(evento, hoje)) {
    return { ok: false, erro: MENSAGENS.vendasEncerradas };
  }
  if (evento.disponiveis === 0) {
    return { ok: false, erro: MENSAGENS.esgotado };
  }
  if (quantidade > evento.disponiveis) {
    return { ok: false, erro: MENSAGENS.insuficientes(evento.disponiveis) };
  }
  const jaTem = ingressosDoUsuario(pedidosExistentes, usuarioId, evento.id);
  if (jaTem + quantidade > LIMITE_POR_PESSOA) {
    return { ok: false, erro: MENSAGENS.limite(jaTem) };
  }
  const cupom = validarCupom(normalizarCupom(pedido.cupom), cupons, hoje);
  if (!cupom.ok) return cupom;

  return {
    ok: true,
    valor: {
      quantidade,
      cupom: cupom.valor,
      totalCentavos: calcularTotal(evento.precoCentavos, quantidade, cupom.valor),
    },
  };
}

/** O cancelamento é permitido até 7 dias antes do evento, com reembolso integral do valor pago. */
export function validarCancelamento(pedido: Pedido, evento: Evento, hoje: string): Resultado<{ reembolsoCentavos: number }> {
  if (pedido.status === 'cancelado') return { ok: false, erro: MENSAGENS.pedidoJaCancelado };
  if (diasEntre(hoje, evento.data) < PRAZO_CANCELAMENTO_DIAS) {
    return { ok: false, erro: MENSAGENS.prazoCancelamento };
  }
  return { ok: true, valor: { reembolsoCentavos: evento.precoCentavos * pedido.quantidade } };
}

export function formatarReais(centavos: number): string {
  const reais = String(Math.floor(centavos / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const cents = String(centavos % 100).padStart(2, '0');
  return `R$ ${reais},${cents}`;
}
