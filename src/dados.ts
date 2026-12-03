// Dados de exemplo. A aplicação guarda tudo em memória e volta a este estado
// quando reinicia ou quando alguém chama POST /api/reset.

import type { Cupom, Evento, Pedido } from './domain/tipos';

/** Data de "hoje" usada pelas regras. Fixa para os testes não dependerem do relógio. */
export const HOJE_PADRAO = '2026-12-10';

export const USUARIO = { id: 'u1', nome: 'Ana Souza' };

export const EVENTOS: Evento[] = [
  { id: 'festival-de-frevo', nome: 'Festival de Frevo', local: 'Marco Zero', data: '2026-12-28', precoCentavos: 8000, disponiveis: 150 },
  { id: 'stand-up-qa-de-plantao', nome: 'Stand-up: QA de Plantão', local: 'Teatro do Parque', data: '2026-12-14', precoCentavos: 5000, disponiveis: 30 },
  { id: 'feira-de-tecnologia', nome: 'Feira de Tecnologia', local: 'Centro de Convenções', data: '2026-12-17', precoCentavos: 4000, disponiveis: 100 },
  { id: 'o-bug-do-milenio', nome: 'Peça: O Bug do Milênio', local: 'Teatro Apolo', data: '2026-12-20', precoCentavos: 6000, disponiveis: 0 },
  { id: 'concerto-de-fim-de-ano', nome: 'Concerto de Fim de Ano', local: 'Paço do Frevo', data: '2026-12-31', precoCentavos: 15000, disponiveis: 3 },
  { id: 'workshop-de-testes', nome: 'Workshop de Testes Automatizados', local: 'Porto Digital', data: '2026-12-05', precoCentavos: 12000, disponiveis: 20 },
];

export const CUPONS: Cupom[] = [
  { codigo: 'FREVO10', descontoPercentual: 10, validoAte: '2026-12-31' },
  { codigo: 'NATAL15', descontoPercentual: 15, validoAte: '2026-12-10' },
  { codigo: 'QA20', descontoPercentual: 20, validoAte: '2026-12-01' },
];

export const PEDIDOS: Pedido[] = [
  { id: 1, usuarioId: 'u1', eventoId: 'festival-de-frevo', quantidade: 2, cupom: null, totalCentavos: 16000, status: 'pago' },
  { id: 2, usuarioId: 'u1', eventoId: 'stand-up-qa-de-plantao', quantidade: 1, cupom: null, totalCentavos: 5000, status: 'pago' },
  { id: 3, usuarioId: 'u1', eventoId: 'festival-de-frevo', quantidade: 1, cupom: null, totalCentavos: 8000, status: 'cancelado' },
];
