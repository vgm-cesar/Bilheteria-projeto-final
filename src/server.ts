// Servidor da Bilheteria: API JSON em /api e telas renderizadas no servidor.
// Usa só o módulo http do Node, sem framework.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatarReais, vendasAbertas } from './domain/regras';
import * as loja from './loja';
import { paginaEvento, paginaEventos, paginaNaoEncontrada, paginaPedidos } from './web/paginas';

const PORTA = Number(process.env.PORT ?? 3000);
const PASTA_PUBLICA = fileURLToPath(new URL('../public/', import.meta.url));

async function lerCorpo(req: IncomingMessage): Promise<string> {
  const partes: Buffer[] = [];
  for await (const parte of req) partes.push(parte as Buffer);
  return Buffer.concat(partes).toString('utf8');
}

function json(res: ServerResponse, status: number, corpo?: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(corpo === undefined ? undefined : JSON.stringify(corpo));
}

function html(res: ServerResponse, status: number, corpo: string): void {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(corpo);
}

function redirecionar(res: ServerResponse, destino: string): void {
  res.writeHead(303, { Location: destino });
  res.end();
}

async function api(req: IncomingMessage, res: ServerResponse, caminho: string): Promise<void> {
  const metodo = req.method ?? 'GET';

  if (metodo === 'GET' && caminho === '/api/eventos') {
    return json(res, 200, loja.listarEventos().map((e) => ({ ...e, vendasAbertas: vendasAbertas(e, loja.hoje()) })));
  }

  const evento = caminho.match(/^\/api\/eventos\/([^/]+)$/);
  if (metodo === 'GET' && evento) {
    const e = loja.buscarEvento(decodeURIComponent(evento[1]!));
    return e
      ? json(res, 200, { ...e, vendasAbertas: vendasAbertas(e, loja.hoje()) })
      : json(res, 404, { erro: 'Evento não encontrado.' });
  }

  if (metodo === 'GET' && caminho === '/api/pedidos') return json(res, 200, loja.listarPedidos());

  if (metodo === 'POST' && caminho === '/api/pedidos') {
    let corpo: { eventoId?: unknown; quantidade?: unknown; cupom?: unknown };
    try {
      corpo = JSON.parse((await lerCorpo(req)) || '{}');
    } catch {
      return json(res, 400, { erro: 'JSON inválido.' });
    }
    if (typeof corpo.eventoId !== 'string') return json(res, 400, { erro: 'Informe o eventoId.' });
    const cupom = typeof corpo.cupom === 'string' ? corpo.cupom : null;
    const resultado = loja.comprar(corpo.eventoId, Number(corpo.quantidade), cupom);
    if (resultado === null) return json(res, 404, { erro: 'Evento não encontrado.' });
    return resultado.ok ? json(res, 201, resultado.valor) : json(res, 422, { erro: resultado.erro });
  }

  const cancelar = caminho.match(/^\/api\/pedidos\/(\d+)\/cancelar$/);
  if (metodo === 'POST' && cancelar) {
    const resultado = loja.cancelar(Number(cancelar[1]));
    if (resultado === null) return json(res, 404, { erro: 'Pedido não encontrado.' });
    return resultado.ok ? json(res, 200, resultado.valor) : json(res, 422, { erro: resultado.erro });
  }

  if (metodo === 'POST' && caminho === '/api/reset') {
    loja.reiniciar();
    return json(res, 204);
  }

  return json(res, 404, { erro: 'Rota não encontrada.' });
}

async function telas(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const metodo = req.method ?? 'GET';
  const caminho = url.pathname;
  const usuario = loja.usuarioAtual().nome;

  if (metodo === 'GET' && caminho === '/') {
    const ok = url.searchParams.get('ok');
    const aviso = ok ? { tipo: 'ok' as const, texto: ok } : null;
    return html(res, 200, paginaEventos(loja.listarEventos(), loja.hoje(), usuario, aviso));
  }

  if (metodo === 'POST' && caminho === '/reset') {
    loja.reiniciar();
    return redirecionar(res, `/?ok=${encodeURIComponent('Dados restaurados ao estado original.')}`);
  }

  const evento = caminho.match(/^\/eventos\/([^/]+)$/);
  if (metodo === 'GET' && evento) {
    const e = loja.buscarEvento(decodeURIComponent(evento[1]!));
    return e ? html(res, 200, paginaEvento(e, loja.hoje(), usuario)) : html(res, 404, paginaNaoEncontrada(usuario));
  }

  const comprar = caminho.match(/^\/eventos\/([^/]+)\/comprar$/);
  if (metodo === 'POST' && comprar) {
    const id = decodeURIComponent(comprar[1]!);
    const form = new URLSearchParams(await lerCorpo(req));
    const quantidade = form.get('quantidade') ?? '';
    const cupom = form.get('cupom') ?? '';
    const resultado = loja.comprar(id, Number(quantidade || NaN), cupom);
    if (resultado === null) return html(res, 404, paginaNaoEncontrada(usuario));
    if (!resultado.ok) {
      const e = loja.buscarEvento(id)!;
      return html(res, 422, paginaEvento(e, loja.hoje(), usuario, { tipo: 'erro', texto: resultado.erro }, { quantidade, cupom }));
    }
    const msg = `Compra realizada! Pedido #${resultado.valor.id}.`;
    return redirecionar(res, `/pedidos?ok=${encodeURIComponent(msg)}`);
  }

  if (metodo === 'GET' && caminho === '/pedidos') {
    const ok = url.searchParams.get('ok');
    const erro = url.searchParams.get('erro');
    const aviso = ok ? { tipo: 'ok' as const, texto: ok } : erro ? { tipo: 'erro' as const, texto: erro } : null;
    return html(res, 200, paginaPedidos(loja.listarPedidos(), loja.listarEventos(), usuario, aviso));
  }

  const cancelar = caminho.match(/^\/pedidos\/(\d+)\/cancelar$/);
  if (metodo === 'POST' && cancelar) {
    const resultado = loja.cancelar(Number(cancelar[1]));
    if (resultado === null) return html(res, 404, paginaNaoEncontrada(usuario));
    if (!resultado.ok) return redirecionar(res, `/pedidos?erro=${encodeURIComponent(resultado.erro)}`);
    const msg = `Pedido cancelado. Reembolso de ${formatarReais(resultado.valor.reembolsoCentavos)}.`;
    return redirecionar(res, `/pedidos?ok=${encodeURIComponent(msg)}`);
  }

  if (metodo === 'GET' && caminho === '/estilo.css') {
    const css = await readFile(join(PASTA_PUBLICA, 'estilo.css'), 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
    return void res.end(css);
  }

  return html(res, 404, paginaNaoEncontrada(usuario));
}

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url.pathname);
    else await telas(req, res, url);
  } catch (erro) {
    console.error(erro);
    if (!res.headersSent) json(res, 500, { erro: 'Erro interno.' });
  }
});

servidor.listen(PORTA, () => {
  console.log(`Bilheteria rodando em http://localhost:${PORTA} (hoje = ${loja.hoje()})`);
});
