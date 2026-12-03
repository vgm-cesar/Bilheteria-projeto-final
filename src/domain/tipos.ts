export type Evento = {
  id: string;
  nome: string;
  local: string;
  /** Data do evento no formato AAAA-MM-DD. */
  data: string;
  /** Preço de um ingresso, em centavos. */
  precoCentavos: number;
  /** Ingressos ainda disponíveis para venda. */
  disponiveis: number;
};

export type Cupom = {
  codigo: string;
  /** Desconto em porcentagem (ex.: 10 = 10%). */
  descontoPercentual: number;
  /** Último dia de validade, no formato AAAA-MM-DD. */
  validoAte: string;
};

export type StatusPedido = 'pago' | 'cancelado';

export type Pedido = {
  id: number;
  usuarioId: string;
  eventoId: string;
  quantidade: number;
  cupom: string | null;
  totalCentavos: number;
  status: StatusPedido;
};

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };
