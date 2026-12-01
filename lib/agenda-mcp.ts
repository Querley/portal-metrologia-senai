export interface EventoAgendaLaboratorio {
  id: string;
  titulo: string;
  descricao: string;
  equipamento: string;
  dataInicioIso: string;
  dataFimIso: string;
  protocolo?: string;
  empresa?: string;
  local?: string;
}

export interface FerramentaMcpDefinicao {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string; description: string }>;
    required: string[];
  };
}

export const FERRAMENTAS_MCP_AGENDA: FerramentaMcpDefinicao[] = [
  {
    name: 'listar_agenda_laboratorio',
    description:
      'Lista compromissos e janelas de entrega do laboratório de metrologia SENAI em formato compatível com Google Calendar.',
    inputSchema: {
      type: 'object',
      properties: {
        equipamento: {
          type: 'string',
          description: 'Nome opcional do equipamento para filtrar (ex: ATOS Q 8M, CONTURA).',
        },
        data_inicio: {
          type: 'string',
          description: 'Data inicial no formato YYYY-MM-DD.',
        },
      },
      required: [],
    },
  },
  {
    name: 'verificar_disponibilidade_equipamento',
    description:
      'Verifica conflitos de agenda para um equipamento específico do laboratório em uma data/janela.',
    inputSchema: {
      type: 'object',
      properties: {
        equipamento: {
          type: 'string',
          description: 'Nome do equipamento (ex: ATOS Q 8M, BOSELLO MAX 80, TIGO SF, CONTURA).',
        },
        data: {
          type: 'string',
          description: 'Data desejada no formato YYYY-MM-DD.',
        },
        horas_estimadas: {
          type: 'number',
          description: 'Duração estimada do serviço em horas.',
        },
      },
      required: ['equipamento', 'data'],
    },
  },
  {
    name: 'gerar_link_google_calendar',
    description:
      'Gera link direto de criação no Google Calendar e payload iCalendar (.ics) para reservar um serviço ou entrega no laboratório.',
    inputSchema: {
      type: 'object',
      properties: {
        titulo: { type: 'string', description: 'Título do evento no Google Calendar.' },
        descricao: { type: 'string', description: 'Detalhes técnicos, protocolo e cliente.' },
        data_iso: { type: 'string', description: 'Data do serviço no formato YYYY-MM-DD.' },
        horas_estimadas: { type: 'number', description: 'Duração em horas (padrão 2h).' },
        local: { type: 'string', description: 'Local do laboratório (padrão SENAI Metrologia).' },
      },
      required: ['titulo', 'data_iso'],
    },
  },
];

function formatarDataUtcGoogleCalendar(data: Date): string {
  return data.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function construirJanelaEventoIso(
  dataIso: string,
  horasEstimadas = 2,
): { inicio: Date; fim: Date } {
  const limpo = dataIso.trim().slice(0, 10);
  const base = /^\d{4}-\d{2}-\d{2}$/.test(limpo)
    ? new Date(`${limpo}T09:00:00-03:00`)
    : new Date();
  const inicio = Number.isNaN(base.getTime()) ? new Date() : base;
  const duracaoHoras = Math.max(1, Math.min(24, Number(horasEstimadas) || 2));
  const fim = new Date(inicio.getTime() + duracaoHoras * 3_600_000);
  return { inicio, fim };
}

export function gerarUrlGoogleCalendar(params: {
  titulo: string;
  descricao?: string;
  dataIso: string;
  horasEstimadas?: number;
  local?: string;
}): string {
  const { inicio, fim } = construirJanelaEventoIso(params.dataIso, params.horasEstimadas);
  const datas = `${formatarDataUtcGoogleCalendar(inicio)}/${formatarDataUtcGoogleCalendar(fim)}`;
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.titulo,
    dates: datas,
    details: params.descricao ?? 'Agendamento gerado pelo Portal de Metrologia SENAI (MCP).',
    location: params.local ?? 'Laboratório de Metrologia SENAI / ZEISS',
  });
  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export function gerarConteudoIcs(evento: EventoAgendaLaboratorio): string {
  const inicio = new Date(evento.dataInicioIso);
  const fim = new Date(evento.dataFimIso);
  const escapar = (texto: string) =>
    texto.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SENAI Metrologia//Portal MCP Agenda//PT-BR',
    'BEGIN:VEVENT',
    `UID:${evento.id}@portal-metrologia-senai`,
    `DTSTAMP:${formatarDataUtcGoogleCalendar(new Date())}`,
    `DTSTART:${formatarDataUtcGoogleCalendar(inicio)}`,
    `DTEND:${formatarDataUtcGoogleCalendar(fim)}`,
    `SUMMARY:${escapar(evento.titulo)}`,
    `DESCRIPTION:${escapar(evento.descricao)}`,
    `LOCATION:${escapar(evento.local ?? 'Laboratório de Metrologia SENAI / ZEISS')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
