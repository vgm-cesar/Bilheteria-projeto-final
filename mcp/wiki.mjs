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
//
// Como este arquivo está organizado (de cima para baixo):
//   1. Configuração ............ de onde a wiki é lida (WIKI_URL) e qual é a página inicial.
//   2. Acesso à wiki ........... baixar, listarPaginas e buscar: o trabalho de verdade.
//   3. Ferramentas ............. FERRAMENTAS (o "cardápio" que o agente vê) e chamarFerramenta.
//   4. Protocolo MCP ........... responder, responderErro e tratar: conversam com o Claude Code.
//   5. Laço principal .......... lê uma mensagem por linha da entrada padrão e responde.
//
// Para ver o servidor funcionando sem o Claude Code, mande mensagens JSON-RPC
// pela entrada padrão, uma por linha. Por exemplo, para listar as ferramentas:
//   echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node mcp/wiki.mjs

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

// ---------------------------------------------------------------------------
// 1. Configuração
// ---------------------------------------------------------------------------

/**
 * Endereço de onde as páginas são lidas.
 * Por padrão, a versão "crua" (raw) da wiki do GitHub, que devolve o Markdown
 * de cada página. Pode ser trocado pela variável de ambiente WIKI_URL, com uma
 * URL ou com o caminho de uma pasta local. A barra final é removida para os
 * endereços montados depois não ficarem com "//".
 */
const WIKI_URL = (process.env.WIKI_URL ?? 'https://raw.githubusercontent.com/wiki/vgm-cesar/Bilheteria-projeto-final').replace(/\/$/, '');
/** Nome da página que lista todas as outras (a Home da wiki do GitHub). */
const PAGINA_INICIAL = 'Home';

/**
 * Escreve mensagens de diagnóstico na saída de ERRO (stderr).
 * Importante: a saída padrão (stdout) é reservada para o protocolo MCP. Qualquer
 * console.log comum ali quebraria a conversa com o Claude Code.
 */
const log = (...partes) => console.error('[wiki]', ...partes);

// ---------------------------------------------------------------------------
// 2. Acesso à wiki
// ---------------------------------------------------------------------------

/**
 * Baixa o conteúdo (Markdown) de uma página da wiki.
 *
 * Cada página da wiki do GitHub é um arquivo <Nome-da-Pagina>.md. Se WIKI_URL
 * for uma URL, busca pela internet; se for uma pasta, lê o arquivo do disco.
 *
 * @param {string} nome  Nome da página, sem ".md". Exemplo: "Cupons".
 * @returns {Promise<string|null>}  O texto da página, ou null se ela não existir.
 * @throws  Se não conseguir acessar a wiki (sem internet, erro do servidor...).
 */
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

/**
 * Descobre quais páginas a wiki tem.
 *
 * A wiki do GitHub não oferece uma lista pronta de páginas, então a regra aqui
 * é: as páginas da wiki são as que a página inicial (Home) lista, com links no
 * formato Markdown [Título](Nome-da-Pagina). Links externos (http...) e
 * repetidos são ignorados. Consequência: página nova só aparece para o agente
 * depois de ganhar um link na Home.
 *
 * @returns {Promise<Array<{nome: string, titulo: string}>>}
 *   A Home primeiro e depois cada página linkada nela.
 *   Exemplo: [{ nome: 'Home', titulo: 'Página inicial' }, { nome: 'Cupons', titulo: 'Cupons' }, ...]
 */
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

/**
 * Normaliza um texto para comparar sem diferenciar acentos nem maiúsculas:
 * "Reembolso", "REEMBOLSO" e "reembolsó" viram todos "reembolso".
 * (NFD separa a letra do acento, e a expressão regular remove os acentos.)
 *
 * @param {string} texto
 * @returns {string}
 */
const semAcento = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/**
 * Procura um termo em todas as páginas da wiki.
 *
 * Passa por cada página de listarPaginas, baixa o texto e guarda as LINHAS em
 * que o termo aparece (sem diferenciar acentos nem maiúsculas). Devolve só as
 * linhas, não a página inteira: o agente usa o resultado para decidir qual
 * página vale a pena ler com ler_pagina.
 *
 * @param {string} termo  Palavra ou trecho. Exemplo: "cupom".
 * @returns {Promise<string>}  Um bloco por página com as linhas encontradas,
 *   ou a mensagem "Nada encontrado para ...".
 */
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

// ---------------------------------------------------------------------------
// 3. Ferramentas
// ---------------------------------------------------------------------------

/**
 * O "cardápio" de ferramentas que este servidor oferece ao agente.
 *
 * É exatamente isto que o Claude Code recebe quando pergunta "que ferramentas
 * você tem?" (método tools/list). O modelo nunca vê o código abaixo: ele decide
 * QUANDO e COMO usar cada ferramenta só pelo nome, pela description e pelo
 * inputSchema. Por isso as descrições dizem para que serve e quando usar.
 *
 * - name ........... o nome da ferramenta. No Claude Code ela aparece como
 *                    mcp__wiki__<name> (por exemplo, mcp__wiki__ler_pagina).
 * - description .... o texto que o modelo lê para decidir usar a ferramenta.
 * - inputSchema .... os parâmetros aceitos, no formato JSON Schema.
 */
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

/**
 * Executa a ferramenta que o agente pediu e devolve o resultado como texto.
 *
 * Recebe o nome da ferramenta (um dos names de FERRAMENTAS) e os argumentos que
 * o modelo preencheu seguindo o inputSchema.
 *
 * @param {string} nome  "listar_paginas", "ler_pagina" ou "buscar".
 * @param {object} args  Os argumentos. Exemplo para ler_pagina: { nome: 'Cupons' }.
 * @returns {Promise<string>}  O texto que volta para o agente.
 * @throws  Com uma mensagem pensada para o agente entender e corrigir o pedido
 *   (por exemplo, "A página X não existe. Use listar_paginas para ver os nomes.").
 */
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

// ---------------------------------------------------------------------------
// 4. Protocolo MCP (JSON-RPC 2.0)
// ---------------------------------------------------------------------------
//
// O Claude Code e este servidor conversam trocando mensagens JSON, uma por
// linha: o Claude Code escreve na entrada padrão (stdin) do servidor, e o
// servidor responde na saída padrão (stdout). Cada pedido tem um "id", e a
// resposta precisa trazer o mesmo id, para o Claude Code saber a que ela se refere.

/**
 * Envia uma resposta de sucesso para o Claude Code.
 *
 * @param {number|string} id  O mesmo id do pedido que está sendo respondido.
 * @param {object} resultado  O conteúdo da resposta.
 */
function responder(id, resultado) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result: resultado }) + '\n');
}

/**
 * Envia uma resposta de erro de PROTOCOLO (pedido mal formado ou método que
 * este servidor não conhece). Erro de ferramenta não usa esta função: ele volta
 * como resultado normal com isError: true, para o agente ler a mensagem e tentar
 * de outro jeito (veja tools/call em tratar).
 *
 * @param {number|string|null} id  O id do pedido (null se nem deu para ler o pedido).
 * @param {number} codigo  Código de erro do JSON-RPC (-32700 JSON inválido, -32601 método não existe).
 * @param {string} mensagem  Explicação do erro.
 */
function responderErro(id, codigo, mensagem) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code: codigo, message: mensagem } }) + '\n');
}

/**
 * Recebe uma mensagem do Claude Code e decide o que fazer, conforme o método:
 *
 * - initialize ...... o "aperto de mão" inicial: diz a versão do protocolo, que
 *                     este servidor oferece ferramentas e manda uma instrução
 *                     geral sobre a wiki.
 * - ping ............ o Claude Code confere se o servidor está vivo.
 * - tools/list ...... devolve o cardápio (FERRAMENTAS).
 * - tools/call ...... executa uma ferramenta (chamarFerramenta) e devolve o texto.
 * - outros .......... notificações (mensagens sem id, como
 *                     "notifications/initialized") não têm resposta; pedidos
 *                     desconhecidos recebem o erro "Método não suportado".
 *
 * @param {{id?: number|string, method: string, params?: object}} mensagem
 */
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

// ---------------------------------------------------------------------------
// 5. Laço principal
// ---------------------------------------------------------------------------
//
// O servidor fica escutando a entrada padrão: cada linha é uma mensagem JSON.
// Linhas vazias são ignoradas; JSON inválido recebe um erro. O processo segue
// vivo enquanto o Claude Code estiver aberto, e termina quando ele fecha.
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
