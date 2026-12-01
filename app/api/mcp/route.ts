import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  construirJanelaEventoIso,
  FERRAMENTAS_MCP_AGENDA,
  gerarConteudoIcs,
  gerarUrlGoogleCalendar,
  type EventoAgendaLaboratorio,
} from '@/lib/agenda-mcp';

export const runtime = 'nodejs';

interface RequisicaoMcpJsonRpc {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: {
    name?: string;
    arguments?: Record<string, unknown>;
  };
}

async function buscarEventosAgendaSupabase(filtros?: {
  equipamento?: string;
  dataInicio?: string;
}): Promise<EventoAgendaLaboratorio[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !serviceKey) return [];

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from('solicitacoes')
    .select(
      'id, codigo, necessidade, prazo_servico, status, empresas(nome_fantasia), orcamentos(equipamento_principal, horas_totais, estado)',
    )
    .order('prazo_servico', { ascending: true })
    .limit(40);

  if (error || !Array.isArray(data)) return [];

  const eventos: EventoAgendaLaboratorio[] = [];
  for (const item of data as Array<Record<string, unknown>>) {
    const prazo = typeof item.prazo_servico === 'string' ? item.prazo_servico.slice(0, 10) : '';
    if (!prazo) continue;
    if (filtros?.dataInicio && prazo < filtros.dataInicio) continue;

    const orcamentos = Array.isArray(item.orcamentos)
      ? (item.orcamentos as Array<Record<string, unknown>>)
      : [];
    const orcPrincipal = orcamentos[0];
    const equipamento = String(orcPrincipal?.equipamento_principal ?? 'A definir');
    if (
      filtros?.equipamento &&
      !equipamento.toLowerCase().includes(filtros.equipamento.toLowerCase())
    ) {
      continue;
    }

    const empresaObj = item.empresas as Record<string, unknown> | null;
    const empresa = String(empresaObj?.nome_fantasia ?? 'Cliente SENAI');
    const codigo = item.codigo ? `#${item.codigo}` : String(item.id).slice(0, 8);
    const horas = Number(orcPrincipal?.horas_totais ?? 2) || 2;
    const { inicio, fim } = construirJanelaEventoIso(prazo, horas);

    eventos.push({
      id: String(item.id),
      titulo: `[${codigo}] ${String(item.necessidade ?? 'Serviço de Metrologia')} — ${equipamento}`,
      descricao: `Empresa: ${empresa}\nEquipamento: ${equipamento}\nHoras estimadas: ${horas}h\nStatus: ${String(item.status ?? '')}`,
      equipamento,
      dataInicioIso: inicio.toISOString(),
      dataFimIso: fim.toISOString(),
      protocolo: codigo,
      empresa,
      local: 'Laboratório de Metrologia SENAI / ZEISS',
    });
  }

  return eventos;
}

export async function GET() {
  return NextResponse.json({
    protocol: 'model-context-protocol',
    version: '2024-11-05',
    server: 'portal-metrologia-senai-google-calendar-mcp',
    tools: FERRAMENTAS_MCP_AGENDA,
  });
}

export async function POST(req: NextRequest) {
  let body: RequisicaoMcpJsonRpc;
  try {
    body = (await req.json()) as RequisicaoMcpJsonRpc;
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido.' } },
      { status: 400 },
    );
  }

  const id = body.id ?? null;
  const method = body.method ?? '';

  if (method === 'initialize') {
    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        serverInfo: {
          name: 'portal-metrologia-senai-google-calendar-mcp',
          version: '1.0.0',
        },
        capabilities: { tools: {} },
      },
    });
  }

  if (method === 'tools/list') {
    return NextResponse.json({
      jsonrpc: '2.0',
      id,
      result: { tools: FERRAMENTAS_MCP_AGENDA },
    });
  }

  if (method === 'tools/call') {
    const nome = body.params?.name ?? '';
    const args = body.params?.arguments ?? {};

    if (nome === 'listar_agenda_laboratorio') {
      const eventos = await buscarEventosAgendaSupabase({
        equipamento: typeof args.equipamento === 'string' ? args.equipamento : undefined,
        dataInicio: typeof args.data_inicio === 'string' ? args.data_inicio : undefined,
      });
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ total: eventos.length, eventos }) }],
          eventos,
        },
      });
    }

    if (nome === 'verificar_disponibilidade_equipamento') {
      const equipamento = String(args.equipamento ?? '');
      const data = String(args.data ?? '').slice(0, 10);
      const eventos = await buscarEventosAgendaSupabase({ equipamento });
      const conflitos = eventos.filter((e) => e.dataInicioIso.slice(0, 10) === data);
      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                equipamento,
                data,
                disponivel: conflitos.length === 0,
                conflitos,
              }),
            },
          ],
          disponivel: conflitos.length === 0,
          conflitos,
        },
      });
    }

    if (nome === 'gerar_link_google_calendar') {
      const titulo = String(args.titulo ?? 'Agendamento SENAI Metrologia');
      const descricao = typeof args.descricao === 'string' ? args.descricao : undefined;
      const dataIso = String(args.data_iso ?? new Date().toISOString().slice(0, 10));
      const horasEstimadas = Number(args.horas_estimadas ?? 2) || 2;
      const local = typeof args.local === 'string' ? args.local : undefined;

      const googleCalendarUrl = gerarUrlGoogleCalendar({
        titulo,
        descricao,
        dataIso,
        horasEstimadas,
        local,
      });
      const { inicio, fim } = construirJanelaEventoIso(dataIso, horasEstimadas);
      const ics = gerarConteudoIcs({
        id: `mcp-${Date.now()}`,
        titulo,
        descricao: descricao ?? '',
        equipamento: 'Laboratório SENAI',
        dataInicioIso: inicio.toISOString(),
        dataFimIso: fim.toISOString(),
        local,
      });

      return NextResponse.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ googleCalendarUrl, ics }) }],
          googleCalendarUrl,
          ics,
        },
      });
    }

    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32601, message: `Ferramenta desconhecida: ${nome}` } },
      { status: 404 },
    );
  }

  return NextResponse.json(
    { jsonrpc: '2.0', id, error: { code: -32601, message: `Método MCP desconhecido: ${method}` } },
    { status: 404 },
  );
}
