import { describe, expect, it } from 'vitest';
import {
  construirJanelaEventoIso,
  FERRAMENTAS_MCP_AGENDA,
  gerarConteudoIcs,
  gerarUrlGoogleCalendar,
} from './agenda-mcp';

describe('agenda-mcp', () => {
  it('define as três ferramentas MCP esperadas para Google Calendar', () => {
    const nomes = FERRAMENTAS_MCP_AGENDA.map((f) => f.name);
    expect(nomes).toEqual([
      'listar_agenda_laboratorio',
      'verificar_disponibilidade_equipamento',
      'gerar_link_google_calendar',
    ]);
  });

  it('constrói janela de evento respeitando duração mínima de 1h e máxima de 24h', () => {
    const { inicio, fim } = construirJanelaEventoIso('2026-12-10', 4);
    expect(fim.getTime() - inicio.getTime()).toBe(4 * 3_600_000);

    const { inicio: i2, fim: f2 } = construirJanelaEventoIso('2026-12-10', 100);
    expect(f2.getTime() - i2.getTime()).toBe(24 * 3_600_000);
  });

  it('gera URL válida do Google Calendar com título, datas e local', () => {
    const url = gerarUrlGoogleCalendar({
      titulo: '[#47] Metalforte — ATOS Q 8M',
      descricao: 'Medição óptica 3D',
      dataIso: '2026-12-15',
      horasEstimadas: 3,
    });
    expect(url).toContain('https://calendar.google.com/calendar/render?');
    expect(url).toContain('action=TEMPLATE');
    expect(url).toContain('Metalforte');
    expect(url).toContain('20261215T120000Z%2F20261215T150000Z');
  });

  it('gera payload iCalendar (.ics) válido com VCALENDAR e VEVENT', () => {
    const ics = gerarConteudoIcs({
      id: 'exec-1',
      titulo: 'Calibração ZEISS',
      descricao: 'Linha 1, bloco padrão',
      equipamento: 'CONTURA',
      dataInicioIso: '2026-12-15T12:00:00.000Z',
      dataFimIso: '2026-12-15T14:00:00.000Z',
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:Calibração ZEISS');
    expect(ics).toContain('DTSTART:20261215T120000Z');
    expect(ics).toContain('DTEND:20261215T140000Z');
    expect(ics).toContain('END:VCALENDAR');
  });
});
