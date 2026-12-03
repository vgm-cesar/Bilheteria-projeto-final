#!/usr/bin/env node
// Servidor MCP da "wiki do time" da Bilheteria.
//
// A wiki não fica neste repositório: ela mora na wiki do GitHub do projeto,
// como uma documentação em Confluence ou Notion. Este servidor busca as páginas
// de lá e oferece três ferramentas ao agente: listar, ler e buscar.
//
// Sem dependências: fala o protocolo MCP (JSON-RPC, uma mensagem por linha)
// pela entrada e saída padrão. O Claude Code liga este servidor sozinho por
// causa do arquivo .mcp.json na raiz do projeto.
//
// Para apontar para outra wiki (ou para uma pasta local, em testes):
//   WIKI_URL=https://raw.githubusercontent.com/wiki/<dono>/<repositorio>
//   WIKI_URL=/caminho/para/a/pasta/da/wiki

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const WIKI_URL = (process.env.WIKI_URL ?? 'https://raw.githubusercontent.com/wiki/vgm-cesar/Bilheteria-projeto-final').replace(/\/$/, '');
const PAGINA_INICIAL = 'Home';

const log = (...partes) => console.error('[wiki]', ...partes);

async function baixar(nome) {
  const arquivo = `${nome}.md`;
  if (/^https?:\/\//.test(WIKI_URL)) {
    let resposta;
    try {
      resposta = await fetch(`${WIKI_URL}/${encodeURIComponent(arquivo)}`);
    } catch {
      throw new Error(`Não consegui acessar a wiki em ${WIKI_URL}. Confira a conexão com a internet.`);
    }
    if (resposta.status === 404) return null;
    if (!resposta.ok) throw new Error(`A wiki respondeu ${resposta.status} para a página ${nome}.`);
    return await resposta.text();
  }
  try {
    return await readFile(join(WIKI_URL, arquivo), 'utf8');
  } catch (erro) {
    if (erro.code === 'ENOENT') return null;
    throw erro;
  }
}

/** As páginas da wiki são as que a página inicial lista: [Título](Nome-da-Pagina). */
async function listarPaginas() {
  const inicial = await baixar(PAGINA_INICIAL);
  if (inicial === null) throw new Error('Não encontrei a página inicial da wiki.');
  const paginas = [{ nome: PAGINA_INICIAL, titulo: 'Página inicial' }];
  for (const [, titulo, nome] of inicial.matchAll(/\[([^\]]+)\]\(([^)\s#]+)\)/g)) {
    if (/^https?:/.test(nome) || paginas.some((p) => p.nome === nome)) continue;
    paginas.push({ nome, titulo });
  }
  return paginas;
}

const semAcento = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

async function buscar(termo) {
  const alvo = semAcento(termo.trim());
  if (!alvo) throw new Error('Informe o que buscar.');
  const achados = [];
  for (const pagina of await listarPaginas()) {
    const texto = await baixar(pagina.nome);
    if (texto === null) continue;
    const linhas = texto.split('\n').filter((linha) => semAcento(linha).includes(alvo));
    if (linhas.length) achados.push(`## ${pagina.titulo} (${pagina.nome})\n${linhas.map((l) => `- ${l.trim()}`).join('\n')}`);
  }
  return achados.length ? achados.join('\n\n') : `Nada encontrado para "${termo}".`;
}

const FERRAMENTAS = [
  {
    name: 'listar_paginas',
    description:
      'Lista as páginas da wiki do time da Bilheteria (regras de negócio, decisões, atas e histórico de mudanças). Use para saber o que existe antes de ler.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ler_pagina',
    description: 'Lê uma página inteira da wiki do time da Bilheteria. Use o nome devolvido por listar_paginas, por exemplo "Cupons".',
    inputSchema: {
      type: 'object',
      properties: { nome: { type: 'string', description: 'Nome da página, como aparece em listar_paginas.' } },
      required: ['nome'],
      additionalProperties: false,
    },
  },
  {
    name: 'buscar',
    description:
      'Busca um termo em todas as páginas da wiki do time da Bilheteria e devolve as linhas onde ele aparece. Use para achar uma regra específica, como "cupom" ou "reembolso".',
    inputSchema: {
      type: 'object',
      properties: { termo: { type: 'string', description: 'Palavra ou trecho a buscar (sem diferenciar acentos nem maiúsculas).' } },
      required: ['termo'],
      additionalProperties: false,
    },
  },
];

async function chamarFerramenta(nome, args = {}) {
  if (nome === 'listar_paginas') {
    const paginas = await listarPaginas();
    return paginas.map((p) => `- ${p.nome}: ${p.titulo}`).join('\n');
  }
  if (nome === 'ler_pagina') {
    const pagina = String(args.nome ?? '').trim().replace(/\.md$/, '');
    if (!pagina) throw new Error('Informe o nome da página.');
    const texto = await baixar(pagina);
    if (texto === null) throw new Error(`A página "${pagina}" não existe. Use listar_paginas para ver os nomes.`);
    return texto;
  }
  if (nome === 'buscar') return await buscar(String(args.termo ?? ''));
  throw new Error(`Ferramenta desconhecida: ${nome}`);
}

function responder(id, resultado) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: resultado }) + '\n');
}

function responderErro(id, codigo, mensagem) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code: codigo, message: mensagem } }) + '\n');
}

async function tratar(mensagem) {
  const { id, method: metodo, params = {} } = mensagem;
  const ehNotificacao = id === undefined || id === null;

  switch (metodo) {
    case 'initialize':
      return responder(id, {
        protocolVersion: params.protocolVersion ?? '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'wiki-bilheteria', version: '1.0.0' },
        instructions: 'Wiki do time da Bilheteria: é onde ficam as regras de negócio. Consulte antes de escrever ou revisar testes.',
      });
    case 'ping':
      return responder(id, {});
    case 'tools/list':
      return responder(id, { tools: FERRAMENTAS });
    case 'tools/call':
      try {
        const texto = await chamarFerramenta(params.name, params.arguments);
        return responder(id, { content: [{ type: 'text', text: texto }] });
      } catch (erro) {
        return responder(id, { content: [{ type: 'text', text: String(erro.message ?? erro) }], isError: true });
      }
    default:
      if (!ehNotificacao) responderErro(id, -32601, `Método não suportado: ${metodo}`);
  }
}

const entrada = createInterface({ input: process.stdin });
entrada.on('line', (linha) => {
  if (!linha.trim()) return;
  let mensagem;
  try {
    mensagem = JSON.parse(linha);
  } catch {
    return responderErro(null, -32700, 'JSON inválido.');
  }
  tratar(mensagem).catch((erro) => log('erro inesperado:', erro));
});
log(`pronto, lendo a wiki em ${WIKI_URL}`);
