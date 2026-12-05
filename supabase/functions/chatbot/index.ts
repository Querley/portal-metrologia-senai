import { CATALOGO_OFICIAL } from './catalogo.ts';

type MensagemHistorico = { autor: 'usuario' | 'assistente'; texto: string };

type ContextoInterno = {
  perfil: string;
  orcamentos?: Array<Record<string, unknown>>;
  indicadores?: Array<Record<string, unknown>>;
  [chave: string]: unknown;
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function sanitizarContextoPorPerfil(contexto: ContextoInterno): unknown {
  if (contexto.perfil !== 'tecnico') return contexto;
  return {
    ...contexto,
    orcamentos: Array.isArray(contexto.orcamentos)
      ? contexto.orcamentos.map((o) => ({
          ...o,
          preco_final: undefined,
          custo_congelado: undefined,
        }))
      : [],
    indicadores: Array.isArray(contexto.indicadores)
      ? contexto.indicadores.map((i) => ({
          ...i,
          custo_estimado: undefined,
          custo_realizado: undefined,
        }))
      : [],
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ erro: 'Método não suportado.' }, 405);
  }

  try {
    const body = (await req.json()) as {
      modo?: 'publico' | 'interno';
      idioma?: 'pt-BR' | 'en' | 'de';
      pergunta?: string;
      historico?: MensagemHistorico[];
      contextoInterno?: ContextoInterno;
    };

    const pergunta = String(body.pergunta ?? '').trim();
    if (!pergunta) {
      return jsonResponse({ erro: 'Pergunta vazia.' }, 400);
    }

    const chaveGemini = Deno.env.get('GEMINI_API_KEY')?.trim();
    if (!chaveGemini) {
      return jsonResponse({ modoResposta: 'fallback_local' }, 200);
    }

    const modo = body.modo === 'interno' ? 'interno' : 'publico';
    const idioma = body.idioma ?? 'pt-BR';
    const historico = Array.isArray(body.historico) ? body.historico.slice(-8) : [];

    const instrucaoIdioma =
      idioma === 'en'
        ? 'Answer in English.'
        : idioma === 'de'
          ? 'Antworten Sie auf Deutsch.'
          : 'Responda em português do Brasil.';

    const perguntaMin = pergunta.toLocaleLowerCase('pt-BR');
    const precisaInstrucoesEtapas = /etapa|instru|procedimento|passo|roteiro/.test(perguntaMin);

    const instrucaoSistema =
      modo === 'interno' && body.contextoInterno
        ? `Você é o Analista de IA Operacional do Laboratório de Metrologia SENAI / ZEISS (perfil ativo: ${body.contextoInterno.perfil}). ` +
          `${instrucaoIdioma} NÃO apenas despeje campos crus do banco como uma consulta SQL — sintetize, interprete, conecte fatos (riscos, gargalos, desvios de hora, retrabalho) e responda perguntas técnicas sobre equipamentos ZEISS e serviços do laboratório usando o catálogo oficial abaixo. ` +
          `Se o usuário pedir um formato curto (ex: "em uma frase", "em 2 linhas", "resuma"), obedeça rigorosamente o limite pedido sem acrescentar blocos extras. Caso contrário, seja objetivo (máximo 6 linhas).\n` +
          `Regras de perfis do portal: Técnico executa etapas e elabora pré-propostas (sem ver valores R$ ou PDFs); Validador revisa, aprova ou devolve pré-propostas e fechamentos técnicos de execução (sem publicar PDF nem gerenciar CMS/máquinas); Administrador tem acesso total (publica PDFs, ativa/desativa máquinas, gerencia CMS e aprova).\n` +
          `${body.contextoInterno.perfil === 'tecnico' ? 'REGRA CRÍTICA: O usuário é Técnico. NUNCA mencione valores em R$, preços, custos ou margens.\n' : ''}` +
          `Catálogo de Equipamentos & Serviços:\n${JSON.stringify({
            equipamentos: CATALOGO_OFICIAL.equipamentos.map((e) => ({
              nome: e.nome,
              tecnologia: e.tecnologia,
              resumo: e.resumo,
              aplicacoes: e.aplicacoes,
            })),
            servicos: CATALOGO_OFICIAL.servicos,
          })}\n` +
          `Dados operacionais relevantes:\n${JSON.stringify({
            ...(precisaInstrucoesEtapas ? { instrucoesPorServico: CATALOGO_OFICIAL.instrucoesPorServico } : {}),
            dados: sanitizarContextoPorPerfil(body.contextoInterno),
          })}`
        : `Você é o Assistente Virtual do Centro de Excelência em Metrologia SENAI / ZEISS (SENAI Fatesg, Goiânia - GO). ` +
          `${instrucaoIdioma} Seja simpático, claro, natural e direto ao ponto (respostas curtas de 3 a 6 linhas para tela de celular; se o usuário pedir 'em uma frase' ou formato curto, obedeça rigorosamente). ` +
          `Responda perguntas livres usando o catálogo oficial abaixo e oriente o visitante a abrir orçamento na aba Solicitar quando aplicável. Nunca invente preços fixos.\n\n` +
          `Catálogo Oficial:\n${JSON.stringify({
            servicos: CATALOGO_OFICIAL.servicos,
            equipamentos: CATALOGO_OFICIAL.equipamentos,
            eventos: CATALOGO_OFICIAL.eventos[idioma],
          })}`;

    const contents = [
      ...historico.map((m) => ({
        role: m.autor === 'usuario' ? 'user' : 'model',
        parts: [{ text: m.texto }],
      })),
      { role: 'user', parts: [{ text: pergunta }] },
    ];

    const modelos = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3-flash-preview'];
    let texto: string | undefined;
    let modeloUsado = modelos[0];

    for (const modelo of modelos) {
      const controlador = new AbortController();
      const timer = setTimeout(() => controlador.abort(), 7000);
      try {
        const resposta = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': chaveGemini,
            },
            signal: controlador.signal,
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: instrucaoSistema }] },
              contents,
              generationConfig: { temperature: 0.3, maxOutputTokens: 4096 },
            }),
          },
        );

        if (!resposta.ok) continue;

        const json = (await resposta.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const candidato = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (candidato) {
          texto = candidato;
          modeloUsado = modelo;
          break;
        }
      } catch {
        continue;
      } finally {
        clearTimeout(timer);
      }
    }

    if (!texto) {
      return jsonResponse({ modoResposta: 'fallback_local' }, 200);
    }

    const rotuloModelo = modeloUsado.includes('lite') ? 'Gemini Flash-Lite' : 'Gemini Flash';
    return jsonResponse({
      modoResposta: 'gemini',
      texto,
      fontes: [
        modo === 'interno'
          ? `IA ${rotuloModelo} • Base Operacional (${body.contextoInterno?.perfil?.toUpperCase() ?? 'INTERNO'})`
          : `IA ${rotuloModelo} • Catálogo Oficial SENAI / ZEISS`,
      ],
    });
  } catch {
    return jsonResponse({ modoResposta: 'fallback_local' }, 200);
  }
});
