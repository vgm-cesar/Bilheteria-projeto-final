// HTML das três telas. Renderizado no servidor, sem JavaScript no navegador.

import { formatarReais, vendasAbertas } from '../domain/regras';
import type { Evento, Pedido } from '../domain/tipos';

export const esc = (texto: unknown): string =>
  String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const dataBR = (iso: string): string => iso.split('-').reverse().join('/');

type Aviso = { tipo: 'ok' | 'erro'; texto: string } | null;

function avisoHtml(aviso: Aviso): string {
  if (!aviso) return '';
  return aviso.tipo === 'erro'
    ? `<p class="aviso erro" role="alert">${esc(aviso.texto)}</p>`
    : `<p class="aviso ok" role="status">${esc(aviso.texto)}</p>`;
}

function layout(titulo: string, usuario: string, conteudo: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)} · Bilheteria</title>
<link rel="stylesheet" href="/estilo.css">
</head>
<body>
<header class="topo">
  <a class="marca" href="/">Bilheteria</a>
  <nav aria-label="Principal"><a href="/">Eventos</a><a href="/pedidos">Meus pedidos</a></nav>
  <span class="usuario">${esc(usuario)}</span>
  <form class="reset" method="post" action="/reset"><button type="submit" class="secundario">Resetar dados</button></form>
</header>
<main>
${conteudo}
</main>
</body>
</html>`;
}

function situacao(evento: Evento, hoje: string): string {
  if (!vendasAbertas(evento, hoje)) return '<span class="selo encerrado">Vendas encerradas</span>';
  if (evento.disponiveis === 0) return '<span class="selo esgotado">Esgotado</span>';
  return `<span class="selo">${evento.disponiveis} disponíveis</span>`;
}

export function paginaEventos(eventos: Evento[], hoje: string, usuario: string, aviso: Aviso = null): string {
  const cards = eventos
    .map(
      (e) => `<li class="card">
  <h2><a href="/eventos/${esc(e.id)}">${esc(e.nome)}</a></h2>
  <p class="meta">${dataBR(e.data)} · ${esc(e.local)}</p>
  <p class="preco">${formatarReais(e.precoCentavos)}</p>
  ${situacao(e, hoje)}
</li>`,
    )
    .join('\n');
  return layout('Eventos', usuario, `<h1>Eventos</h1>\n${avisoHtml(aviso)}\n<ul class="eventos">\n${cards}\n</ul>`);
}

type FormCompra = { quantidade: string; cupom: string };

export function paginaEvento(evento: Evento, hoje: string, usuario: string, aviso: Aviso = null, form?: FormCompra): string {
  const podeComprar = vendasAbertas(evento, hoje) && evento.disponiveis > 0;
  const formulario = podeComprar
    ? `<form class="compra" method="post" action="/eventos/${esc(evento.id)}/comprar">
  <label for="quantidade">Quantidade</label>
  <input id="quantidade" name="quantidade" type="number" min="1" max="4" value="${esc(form?.quantidade ?? '1')}">
  <label for="cupom">Cupom (opcional)</label>
  <input id="cupom" name="cupom" type="text" value="${esc(form?.cupom ?? '')}">
  <button type="submit">Finalizar compra</button>
</form>`
    : '';
  return layout(
    evento.nome,
    usuario,
    `<p><a href="/">← Voltar para eventos</a></p>
<h1>${esc(evento.nome)}</h1>
<dl class="detalhes">
  <dt>Data</dt><dd>${dataBR(evento.data)}</dd>
  <dt>Local</dt><dd>${esc(evento.local)}</dd>
  <dt>Preço</dt><dd>${formatarReais(evento.precoCentavos)}</dd>
  <dt>Situação</dt><dd>${situacao(evento, hoje)}</dd>
</dl>
${avisoHtml(aviso)}
${formulario}`,
  );
}

export function paginaPedidos(pedidos: Pedido[], eventos: Evento[], usuario: string, aviso: Aviso = null): string {
  const nome = (id: string) => eventos.find((e) => e.id === id)?.nome ?? id;
  const linhas = pedidos
    .map(
      (p) => `<tr>
  <td>#${p.id}</td>
  <td>${esc(nome(p.eventoId))}</td>
  <td>${p.quantidade}</td>
  <td>${p.cupom ? esc(p.cupom) : '—'}</td>
  <td>${formatarReais(p.totalCentavos)}</td>
  <td><span class="status ${p.status}">${p.status === 'pago' ? 'Pago' : 'Cancelado'}</span></td>
  <td>${
    p.status === 'pago'
      ? `<form method="post" action="/pedidos/${p.id}/cancelar"><button type="submit" class="secundario" aria-label="Cancelar pedido ${p.id}">Cancelar</button></form>`
      : ''
  }</td>
</tr>`,
    )
    .join('\n');
  const tabela = pedidos.length
    ? `<div class="tabela"><table>
<thead><tr><th>Pedido</th><th>Evento</th><th>Qtd.</th><th>Cupom</th><th>Total</th><th>Status</th><th><span class="oculto">Ações</span></th></tr></thead>
<tbody>
${linhas}
</tbody>
</table></div>`
    : '<p>Você ainda não tem pedidos.</p>';
  return layout('Meus pedidos', usuario, `<h1>Meus pedidos</h1>\n${avisoHtml(aviso)}\n${tabela}`);
}

export function paginaNaoEncontrada(usuario: string): string {
  return layout('Não encontrado', usuario, '<h1>Página não encontrada</h1><p><a href="/">Voltar para eventos</a></p>');
}
