// Estado da aplicação em memória e as operações que a API e as telas usam.

import { CUPONS, EVENTOS, HOJE_PADRAO, PEDIDOS, USUARIO } from './dados';
import { validarCancelamento, validarCompra } from './domain/regras';
import type { Evento, Pedido, Resultado } from './domain/tipos';

export const hoje = (): string => process.env.HOJE ?? HOJE_PADRAO;

let eventos: Evento[] = [];
let pedidos: Pedido[] = [];
let proximoId = 1;

export function reiniciar(): void {
  eventos = structuredClone(EVENTOS);
  pedidos = structuredClone(PEDIDOS);
  proximoId = Math.max(0, ...pedidos.map((p) => p.id)) + 1;
}
reiniciar();

export const usuarioAtual = () => USUARIO;
export const listarEventos = (): Evento[] => eventos;
export const buscarEvento = (id: string): Evento | undefined => eventos.find((e) => e.id === id);
export const listarPedidos = (): Pedido[] => pedidos.filter((p) => p.usuarioId === USUARIO.id);

export function comprar(eventoId: string, quantidade: number, cupom: string | null): Resultado<Pedido> | null {
  const evento = buscarEvento(eventoId);
  if (!evento) return null;

  const validacao = validarCompra({ evento, usuarioId: USUARIO.id, quantidade, cupom }, pedidos, CUPONS, hoje());
  if (!validacao.ok) return validacao;

  const pedido: Pedido = {
    id: proximoId++,
    usuarioId: USUARIO.id,
    eventoId: evento.id,
    quantidade: validacao.valor.quantidade,
    cupom: validacao.valor.cupom?.codigo ?? null,
    totalCentavos: validacao.valor.totalCentavos,
    status: 'pago',
  };
  pedidos.push(pedido);
  evento.disponiveis -= pedido.quantidade;
  return { ok: true, valor: pedido };
}

export function cancelar(pedidoId: number): Resultado<{ pedido: Pedido; reembolsoCentavos: number }> | null {
  const pedido = listarPedidos().find((p) => p.id === pedidoId);
  if (!pedido) return null;
  const evento = buscarEvento(pedido.eventoId);
  if (!evento) return null;

  const validacao = validarCancelamento(pedido, evento, hoje());
  if (!validacao.ok) return validacao;

  pedido.status = 'cancelado';
  evento.disponiveis += pedido.quantidade;
  return { ok: true, valor: { pedido, reembolsoCentavos: validacao.valor.reembolsoCentavos } };
}
