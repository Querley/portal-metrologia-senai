import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { formatarDinheiro } from '@lib/calculos';
import { correspondeBusca } from '@lib/busca-e-filtros';
import type { ContextoOperacionalLaboratorio } from '@lib/chatbot-metrologia';
import {
  formatarDesvio,
  formatarHoras,
  podeFormalizarLicao,
} from '@lib/conhecimento-persistente';
import type { PerfilInterno } from '@lib/contratos';
import { podeConsultarCustos } from '@lib/custos-equipamento';
import { quartis } from '@lib/recomendacao';
import { servicosOficiais } from '@lib/servicos';
import { CORES, estilosComuns } from '../../theme';
import { DonutChartNativo } from './DonutChartNativo';
import type { ServicoCatalogoDb } from './OrcamentosTab';

function MiniPizzaConhecimento({
  titulo,
  centroValor,
  centroRotulo,
  fatias,
  colapsado = false,
  aoAlternarColapso,
}: {
  titulo: string;
  centroValor: string;
  centroRotulo: string;
  fatias: Array<{ rotulo: string; valor: number; cor: string; aoTocar: () => void }>;
  colapsado?: boolean;
  aoAlternarColapso?: () => void;
}) {
  const total = fatias.reduce((acc, f) => acc + f.valor, 0);
  const raio = 36;
  const circ = 2 * Math.PI * raio;
  let acumulado = 0;

  return (
    <View style={estilosComuns.card}>
      <TouchableOpacity
        style={estilosComuns.linhaEntre}
        disabled={!aoAlternarColapso}
        onPress={aoAlternarColapso}
      >
        <Text style={[estilosComuns.tituloSecao, { flex: 1 }]}>{titulo}</Text>
        {aoAlternarColapso && (
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: CORES.azulPrincipal }}>
            {colapsado ? '▸ Abrir' : '▾ Ocultar'}
          </Text>
        )}
      </TouchableOpacity>
      {!colapsado && (
      <View style={styles.linhaPizza}>
        {typeof document !== 'undefined' ? (
          <View style={styles.svgContainer}>
            {React.createElement(
              'svg',
              { width: 108, height: 108, viewBox: '0 0 100 100' },
              React.createElement('circle', {
                cx: 50,
                cy: 50,
                r: raio,
                fill: 'transparent',
                stroke: '#E2E8F0',
                strokeWidth: 15,
              }),
              ...(total > 0
                ? fatias
                    .filter((f) => f.valor > 0)
                    .map((f) => {
                      const frac = f.valor / total;
                      const dash = frac * circ;
                      const offset = -acumulado * circ;
                      acumulado += frac;
                      return React.createElement('circle', {
                        key: f.rotulo,
                        cx: 50,
                        cy: 50,
                        r: raio,
                        fill: 'transparent',
                        stroke: f.cor,
                        strokeWidth: 15,
                        strokeDasharray: `${dash} ${circ}`,
                        strokeDashoffset: offset,
                        transform: 'rotate(-90 50 50)',
                      });
                    })
                : []),
            )}
            <View style={styles.centroPizza}>
              <Text style={styles.centroValor}>{centroValor}</Text>
              <Text style={styles.centroRotulo}>{centroRotulo}</Text>
            </View>
          </View>
        ) : (
          <DonutChartNativo
            fatias={fatias}
            centroValor={centroValor}
            centroRotulo={centroRotulo}
          />
        )}
        <View style={{ flex: 1, gap: 6 }}>
          {fatias.map((f) => {
            const pct = total > 0 ? Math.round((f.valor / total) * 100) : 0;
            return (
              <TouchableOpacity key={f.rotulo} style={styles.itemLegenda} onPress={f.aoTocar}>
                <View style={[styles.pontoCor, { backgroundColor: f.cor }]} />
                <Text style={styles.legendaTexto} numberOfLines={1}>
                  {f.rotulo}
                </Text>
                <Text style={styles.legendaValor}>
                  {f.valor} ({pct}%)
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      )}
    </View>
  );
}

export function ConhecimentoTab({
  contexto,
  perfil,
  servicosDb,
  aoCriarLicao,
  aoFormalizarLicao,
  aoConsultarRecomendacao,
  aoRolarParaLista,
}: {
  contexto: ContextoOperacionalLaboratorio;
  perfil: PerfilInterno;
  servicosDb: ServicoCatalogoDb[];
  aoCriarLicao: (execucaoId: string, resumo: string, assuntos: string[]) => Promise<boolean>;
  aoFormalizarLicao: (licaoId: string) => Promise<void>;
  aoConsultarRecomendacao: (servicoId: string, quantidade: number) => Promise<string>;
  aoRolarParaLista?: (y: number) => void;
}) {
  const [listaY, setListaY] = useState(0);
  const [secoesAbertas, setSecoesAbertas] = useState<Record<string, boolean>>({
    assertividade: false,
    cobertura: false,
    esforco: false,
    temas: false,
  });
  const alternarSecao = (chave: string) =>
    setSecoesAbertas((atual) => ({ ...atual, [chave]: !atual[chave] }));
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'todos' | 'sem_licao' | 'em_validacao' | 'formalizada' | 'assertivo'>('todos');
  const [ordenacao, setOrdenacao] = useState<'recentes' | 'antigas' | 'empresa' | 'desvio'>('recentes');
  const [resumos, setResumos] = useState<Record<string, string>>({});
  const [assuntos, setAssuntos] = useState<Record<string, string>>({});

  // Recomendador Q1–Q3 (colapsável)
  const [simuladorAberto, setSimuladorAberto] = useState(false);
  const [servicoRecId, setServicoRecId] = useState(servicosDb[0]?.id ?? '');
  const [qtdRec, setQtdRec] = useState('10');
  const [resultadoRec, setResultadoRec] = useState('');

  const exibeCustos = podeConsultarCustos(perfil);
  const podeFormalizar = podeFormalizarLicao(perfil);

  const semLicao = contexto.indicadores.filter((i) => !i.licao_id).length;
  const emValidacao = contexto.indicadores.filter((i) => i.licao_estado === 'em_validacao').length;
  const formalizadas = contexto.indicadores.filter((i) => i.licao_estado === 'formalizada').length;
  const comparaveis = contexto.indicadores.filter((i) => i.esforco_assertivo !== null);
  const assertivos = comparaveis.filter((i) => i.esforco_assertivo).length;
  const comDesvio = comparaveis.length - assertivos;
  const assertividadePct =
    comparaveis.length > 0 ? Math.round((assertivos / comparaveis.length) * 100) : 0;

  // Top assuntos mais recorrentes nas lições
  const topAssuntos = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const ind of contexto.indicadores) {
      for (const a of ind.licao_assuntos ?? []) {
        const tag = a.trim();
        if (tag) mapa.set(tag, (mapa.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(mapa.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [contexto.indicadores]);
  const maxAssunto = Math.max(1, ...topAssuntos.map(([, v]) => v));

  const [filtroHoras, setFiltroHoras] = useState<'desvios' | 'assertivos' | 'maior_carga' | 'recentes'>('desvios');
  const [dropdownHorasAberto, setDropdownHorasAberto] = useState(false);

  const OPCOES_FILTRO_HORAS: Array<{ id: typeof filtroHoras; rotulo: string }> = [
    { id: 'desvios', rotulo: 'Maiores desvios' },
    { id: 'assertivos', rotulo: 'Mais assertivos' },
    { id: 'maior_carga', rotulo: 'Maior carga' },
    { id: 'recentes', rotulo: 'Mais recentes' },
  ];

  const comparativoHoras = useMemo(() => {
    const lista = [...contexto.indicadores].filter(
      (i) => Number(i.horas_estimadas ?? 0) > 0 || Number(i.horas_realizadas ?? 0) > 0,
    );
    if (filtroHoras === 'desvios') {
      lista.sort(
        (a, b) =>
          Math.abs(Number(b.horas_realizadas ?? 0) - Number(b.horas_estimadas ?? 0)) -
          Math.abs(Number(a.horas_realizadas ?? 0) - Number(a.horas_estimadas ?? 0)),
      );
    } else if (filtroHoras === 'assertivos') {
      lista.sort(
        (a, b) =>
          Math.abs(Number(a.horas_realizadas ?? 0) - Number(a.horas_estimadas ?? 0)) -
          Math.abs(Number(b.horas_realizadas ?? 0) - Number(b.horas_estimadas ?? 0)),
      );
    } else if (filtroHoras === 'maior_carga') {
      lista.sort(
        (a, b) =>
          Math.max(Number(b.horas_estimadas ?? 0), Number(b.horas_realizadas ?? 0)) -
          Math.max(Number(a.horas_estimadas ?? 0), Number(a.horas_realizadas ?? 0)),
      );
    }
    return lista.slice(0, 5);
  }, [contexto.indicadores, filtroHoras]);

  const maxHoras = Math.max(
    1,
    ...comparativoHoras.flatMap((i) => [
      Number(i.horas_estimadas ?? 0),
      Number(i.horas_realizadas ?? 0),
    ]),
  );

  const conhecimentoLicoes = useMemo(() => {
    const mapaServ = new Map<string, { somaAbs: number; qtd: number }>();
    for (const ind of contexto.indicadores) {
      const est = Number(ind.horas_estimadas ?? 0);
      const real = Number(ind.horas_realizadas ?? 0);
      if (est <= 0) continue;
      const atual = mapaServ.get(ind.servico_slug) ?? { somaAbs: 0, qtd: 0 };
      atual.somaAbs += Math.abs(real - est) / est;
      atual.qtd += 1;
      mapaServ.set(ind.servico_slug, atual);
    }
    let piorServ = '';
    let piorErro = 0;
    for (const [slug, v] of mapaServ.entries()) {
      const m = (v.somaAbs / v.qtd) * 100;
      if (m > piorErro) {
        piorErro = m;
        piorServ = slug;
      }
    }
    return {
      alertaDesvio: piorServ
        ? `${piorServ} concentra o maior erro médio de estimativa (${Math.round(piorErro)}%). Use o Simulador de Horas abaixo antes de orçar.`
        : 'Sem desvios relevantes registrados nas estimativas.',
      alertaCobertura:
        semLicao > 0
          ? `${semLicao} execução(ões) ainda não têm lição registrada — toque para localizar e documentar.`
          : emValidacao > 0
            ? `${emValidacao} lição(ões) aguardando formalização do Validador/Admin.`
            : '100% das execuções comparáveis possuem lições registradas.',
      temaDominante: topAssuntos[0]
        ? `Tema mais recorrente: "${topAssuntos[0][0]}" (${topAssuntos[0][1]} ocorrências).`
        : 'Nenhum tema recorrente catalogado ainda.',
    };
  }, [contexto.indicadores, emValidacao, semLicao, topAssuntos]);

  const indicadoresVisiveis = useMemo(() => {
    return contexto.indicadores
      .filter((ind) => {
        if (filtro === 'sem_licao' && ind.licao_id) return false;
        if (filtro === 'em_validacao' && ind.licao_estado !== 'em_validacao') return false;
        if (filtro === 'formalizada' && ind.licao_estado !== 'formalizada') return false;
        if (filtro === 'assertivo' && !ind.esforco_assertivo) return false;
        return correspondeBusca(
          busca,
          ind.solicitacao_codigo,
          `DEM-SOL-${String(ind.solicitacao_codigo).padStart(4, '0')}`,
          ind.empresa_nome,
          ind.servico_slug,
          ind.licao_resumo,
          ind.licao_assuntos.join(' '),
        );
      })
      .sort((a, b) => {
        if (ordenacao === 'antigas') return Number(a.solicitacao_codigo) - Number(b.solicitacao_codigo);
        if (ordenacao === 'empresa') return a.empresa_nome.localeCompare(b.empresa_nome, 'pt-BR');
        if (ordenacao === 'desvio') {
          return Math.abs(Number(b.desvio_esforco ?? 0)) - Math.abs(Number(a.desvio_esforco ?? 0));
        }
        return Number(b.solicitacao_codigo) - Number(a.solicitacao_codigo);
      });
  }, [busca, contexto.indicadores, filtro, ordenacao]);

  const simulacaoLocalQ1Q3 = useMemo(() => {
    const idAtivo = servicoRecId || servicosDb[0]?.id || '';
    const srv = servicosDb.find((s) => s.id === idAtivo);
    if (!srv) return { suficiente: false, total: 0, q1: 0, mediana: 0, q3: 0 };
    const vals = contexto.indicadores
      .filter((i) => i.servico_slug === srv.slug)
      .map((i) => {
        const sol = contexto.solicitacoes.find((s) => s.codigo === i.solicitacao_codigo);
        const qtdHist = Math.max(1, Number(sol?.quantidade ?? 1));
        const h = Number(i.horas_realizadas ?? i.horas_estimadas ?? 0);
        return h > 0 ? h / qtdHist : 0;
      })
      .filter((v) => Number.isFinite(v) && v > 0);
    if (vals.length < 3) return { suficiente: false, total: vals.length, q1: 0, mediana: 0, q3: 0 };
    const q = quartis(vals);
    return {
      suficiente: true,
      total: vals.length,
      q1: q ? Number(q.q1.toFixed(2)) : 0,
      mediana: q ? Number(q.mediana.toFixed(2)) : 0,
      q3: q ? Number(q.q3.toFixed(2)) : 0,
    };
  }, [contexto.indicadores, contexto.solicitacoes, servicoRecId, servicosDb]);

  return (
    <View>
      {/* KPIs clicáveis primeiro (igual à Visão Geral) */}
      <View style={styles.gradeKpis}>
        {[
          { rotulo: 'Sem lição', valor: semLicao, id: 'sem_licao' as const },
          { rotulo: 'Em validação', valor: emValidacao, id: 'em_validacao' as const },
          { rotulo: 'Formalizadas', valor: formalizadas, id: 'formalizada' as const },
          { rotulo: 'Assertivos', valor: assertivos, id: 'assertivo' as const },
        ].map((k) => (
          <TouchableOpacity
            key={k.rotulo}
            style={[
              styles.cardKpi,
              filtro === k.id && { borderColor: CORES.azulPrincipal, borderWidth: 2 },
            ]}
            onPress={() => {
              setFiltro((atual) => (atual === k.id ? 'todos' : k.id));
              if (listaY > 0) aoRolarParaLista?.(listaY);
            }}
          >
            <Text style={styles.kpiValor}>{k.valor}</Text>
            <Text style={styles.kpiRotulo}>{k.rotulo}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Síntese & Conhecimento Aprendido (Compacto e Visual) */}
      <View style={[estilosComuns.card, { borderLeftWidth: 4, borderLeftColor: CORES.azulPrincipal }]}>
        <Text style={estilosComuns.badge}>CONHECIMENTO & CALIBRAÇÃO</Text>
        <Text style={estilosComuns.tituloSecao}>Panorama de Aprendizado</Text>
        <View style={{ gap: 8, marginTop: 8 }}>
          <View style={styles.insightBox}>
            <Text style={styles.insightTitulo}>📐 Precisão das estimativas</Text>
            <Text style={styles.insightTexto}>{conhecimentoLicoes.alertaDesvio}</Text>
          </View>
          <TouchableOpacity
            style={styles.insightBox}
            onPress={() => setFiltro(semLicao > 0 ? 'sem_licao' : emValidacao > 0 ? 'em_validacao' : 'todos')}
          >
            <Text style={styles.insightTitulo}>📝 Cobertura de conhecimento</Text>
            <Text style={styles.insightTexto}>{conhecimentoLicoes.alertaCobertura}</Text>
          </TouchableOpacity>
          <View style={styles.insightBox}>
            <Text style={styles.insightTitulo}>🏷️ Padrão identificado</Text>
            <Text style={styles.insightTexto}>{conhecimentoLicoes.temaDominante}</Text>
          </View>
        </View>
      </View>

      {/* Painéis Visuais BI de Lições e Assertividade (Colapsáveis) */}
      <MiniPizzaConhecimento
        titulo="Precisão das Estimativas"
        centroValor={`${assertividadePct}%`}
        centroRotulo="assertivo"
        colapsado={!secoesAbertas.assertividade}
        aoAlternarColapso={() => alternarSecao('assertividade')}
        fatias={[
          { rotulo: 'Dentro da faixa', valor: assertivos, cor: '#059669', aoTocar: () => { setFiltro('assertivo'); if (listaY > 0) aoRolarParaLista?.(listaY); } },
          { rotulo: 'Com desvio', valor: comDesvio, cor: '#DC2626', aoTocar: () => { setFiltro('todos'); if (listaY > 0) aoRolarParaLista?.(listaY); } },
        ]}
      />

      <MiniPizzaConhecimento
        titulo="Cobertura de Lições Aprendidas"
        centroValor={String(formalizadas)}
        centroRotulo="formaliz."
        colapsado={!secoesAbertas.cobertura}
        aoAlternarColapso={() => alternarSecao('cobertura')}
        fatias={[
          { rotulo: 'Formalizadas', valor: formalizadas, cor: '#0284C7', aoTocar: () => { setFiltro('formalizada'); if (listaY > 0) aoRolarParaLista?.(listaY); } },
          { rotulo: 'Em validação', valor: emValidacao, cor: '#7C3AED', aoTocar: () => { setFiltro('em_validacao'); if (listaY > 0) aoRolarParaLista?.(listaY); } },
          { rotulo: 'Sem lição', valor: semLicao, cor: '#F59E0B', aoTocar: () => { setFiltro('sem_licao'); if (listaY > 0) aoRolarParaLista?.(listaY); } },
        ]}
      />

      {/* Gráfico de Barras Duplas: Horas Estimadas vs Realizadas com Dropdown */}
      {comparativoHoras.length > 0 && (
        <View style={estilosComuns.card}>
          <TouchableOpacity style={estilosComuns.linhaEntre} onPress={() => alternarSecao('esforco')}>
            <Text style={[estilosComuns.tituloSecao, { flex: 1 }]}>Esforço: Estimado × Realizado</Text>
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: CORES.azulPrincipal }}>
              {secoesAbertas.esforco ? '▾ Ocultar' : '▸ Abrir'}
            </Text>
          </TouchableOpacity>

          {secoesAbertas.esforco && (
          <View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Text style={styles.legendaMini}>🟦 Estimado</Text>
              <Text style={styles.legendaMini}>🟩 No prazo</Text>
              <Text style={styles.legendaMini}>🟥 Acima</Text>
            </View>
            <TouchableOpacity
              style={styles.dropdownBtn}
              onPress={() => setDropdownHorasAberto((a) => !a)}
            >
              <Text style={styles.dropdownBtnTexto}>
                {OPCOES_FILTRO_HORAS.find((o) => o.id === filtroHoras)?.rotulo} ▾
              </Text>
            </TouchableOpacity>
          </View>

          {dropdownHorasAberto && (
            <View style={styles.dropdownMenu}>
              {OPCOES_FILTRO_HORAS.map((op) => {
                const ativo = filtroHoras === op.id;
                return (
                  <TouchableOpacity
                    key={op.id}
                    style={[styles.dropdownItem, ativo && styles.dropdownItemAtivo]}
                    onPress={() => {
                      setFiltroHoras(op.id);
                      setDropdownHorasAberto(false);
                    }}
                  >
                    <Text style={[styles.dropdownItemTexto, ativo && { color: CORES.azulPrincipal, fontWeight: '800' }]}>
                      {ativo ? '✓ ' : ''}{op.rotulo}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={styles.areaColunas}>
            {comparativoHoras.map((ind) => {
              const est = Number(ind.horas_estimadas ?? 0);
              const real = Number(ind.horas_realizadas ?? 0);
              const altEst = Math.max(8, Math.round((est / maxHoras) * 86));
              const altReal = Math.max(8, Math.round((real / maxHoras) * 86));
              const corReal = real > est ? '#DC2626' : '#059669';
              return (
                <View key={ind.execucao_id} style={styles.colunaItem}>
                  <Text style={styles.valorTopoColuna}>
                    {est}h/{real}h
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                    <View style={[styles.barraDupla, { height: altEst, backgroundColor: '#0284C7' }]} />
                    <View style={[styles.barraDupla, { height: altReal, backgroundColor: corReal }]} />
                  </View>
                  <Text style={styles.rotuloBaseColuna} numberOfLines={1}>
                    #{ind.solicitacao_codigo}
                  </Text>
                </View>
              );
            })}
          </View>
          </View>
          )}
        </View>
      )}

      {/* Ranking de Temas / Causas mais recorrentes */}
      {topAssuntos.length > 0 && (
        <View style={estilosComuns.card}>
          <TouchableOpacity style={estilosComuns.linhaEntre} onPress={() => alternarSecao('temas')}>
            <Text style={[estilosComuns.tituloSecao, { flex: 1 }]}>Temas Mais Recorrentes</Text>
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: CORES.azulPrincipal }}>
              {secoesAbertas.temas ? '▾ Ocultar' : '▸ Abrir'}
            </Text>
          </TouchableOpacity>
          {secoesAbertas.temas && (
          <View style={{ marginTop: 8, gap: 8 }}>
            {topAssuntos.map(([tag, qtd], idx) => (
              <View key={tag}>
                <View style={estilosComuns.linhaEntre}>
                  <Text style={[styles.legendaTexto, { flex: 1 }]}>
                    {idx + 1}. {tag}
                  </Text>
                  <Text style={styles.legendaValor}>{qtd}</Text>
                </View>
                <View style={styles.trilhoBarra}>
                  <View
                    style={[
                      styles.preenchimentoBarra,
                      { width: `${Math.max(10, Math.round((qtd / maxAssunto) * 100))}%` },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
          )}
        </View>
      )}

      {/* Simulador de Recomendação Q1–Q3 (Colapsável) */}
      <View style={estilosComuns.card}>
        <TouchableOpacity
          style={estilosComuns.linhaEntre}
          onPress={() => setSimuladorAberto((a) => !a)}
        >
          <Text style={estilosComuns.tituloSecao}>Simulador de Horas</Text>
          <Text style={{ fontSize: 12, fontWeight: '800', color: CORES.azulPrincipal }}>
            {simuladorAberto ? '▾ Fechar' : '▸ Abrir'}
          </Text>
        </TouchableOpacity>
        {simuladorAberto && (
          <View style={{ marginTop: 8 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
              {servicosDb.map((srv) => {
                const info = servicosOficiais.find((o) => o.slug === srv.slug);
                const ativo = (servicoRecId || servicosDb[0]?.id) === srv.id;
                return (
                  <TouchableOpacity
                    key={srv.id}
                    style={[estilosComuns.chip, ativo && estilosComuns.chipAtivo, { marginRight: 6 }]}
                    onPress={() => setServicoRecId(srv.id)}
                  >
                    <Text style={[estilosComuns.chipTexto, ativo && estilosComuns.chipTextoAtivo]}>
                      {info?.titulo ?? srv.slug}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={estilosComuns.linha}>
              <TextInput
                style={[estilosComuns.input, { flex: 1 }]}
                keyboardType="numeric"
                value={qtdRec}
                onChangeText={setQtdRec}
                placeholder="Qtd peças"
              />
              <TouchableOpacity
                style={estilosComuns.botaoPrimario}
                onPress={async () => {
                  const id = servicoRecId || servicosDb[0]?.id || '';
                  if (!id) return;
                  const msg = await aoConsultarRecomendacao(id, Number(qtdRec) || 1);
                  setResultadoRec(msg);
                }}
              >
                <Text style={estilosComuns.textoBotaoPrimario}>Recomendar</Text>
              </TouchableOpacity>
            </View>
            <View style={{ marginTop: 8, backgroundColor: '#F0F9FF', padding: 8, borderRadius: 8 }}>
              {simulacaoLocalQ1Q3.suficiente ? (
                <Text style={{ fontSize: 12, color: CORES.azulEscuro, fontWeight: '700' }}>
                  📊 Histórico ({simulacaoLocalQ1Q3.total} reg.): Típico {simulacaoLocalQ1Q3.mediana}h/pç · Faixa {simulacaoLocalQ1Q3.q1}h–{simulacaoLocalQ1Q3.q3}h/pç → Lote ({Math.max(1, Number(qtdRec) || 1)} pçs): {(simulacaoLocalQ1Q3.q1 * Math.max(1, Number(qtdRec) || 1)).toFixed(1)}h–{(simulacaoLocalQ1Q3.q3 * Math.max(1, Number(qtdRec) || 1)).toFixed(1)}h (Típico {(simulacaoLocalQ1Q3.mediana * Math.max(1, Number(qtdRec) || 1)).toFixed(1)}h)
                </Text>
              ) : (
                <Text style={{ fontSize: 12, color: CORES.textoSuave }}>
                  📊 Histórico insuficiente para este serviço ({simulacaoLocalQ1Q3.total}/3 registros normalizados por peça).
                </Text>
              )}
            </View>
            {resultadoRec ? <Text style={styles.resultadoRec}>{resultadoRec}</Text> : null}
          </View>
        )}
      </View>

      {/* Busca e Filtros (Colapsável por padrão + alvo de scroll automático) */}
      <View
        style={estilosComuns.card}
        onLayout={(e) => setListaY(e.nativeEvent.layout.y)}
      >
        <TouchableOpacity
          style={estilosComuns.linhaEntre}
          onPress={() => setFiltrosAbertos((a) => !a)}
        >
          <Text style={estilosComuns.tituloSecao}>
            🔎 Busca e Filtros ({indicadoresVisiveis.length}/{contexto.indicadores.length})
          </Text>
          <Text style={{ fontSize: 12, fontWeight: '800', color: CORES.azulPrincipal }}>
            {filtrosAbertos ? '▾ Fechar' : '▸ Abrir'}
          </Text>
        </TouchableOpacity>
        {(busca || filtro !== 'todos') && (
          <TouchableOpacity
            style={{ marginTop: 4 }}
            onPress={() => {
              setBusca('');
              setFiltro('todos');
            }}
          >
            <Text style={styles.linkLimpar}>Limpar filtros ativos</Text>
          </TouchableOpacity>
        )}
        {filtrosAbertos && (
          <View>
        <TextInput
          style={[estilosComuns.input, { marginTop: 8 }]}
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar protocolo, empresa, serviço ou lição..."
          placeholderTextColor={CORES.textoSuave}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'sem_licao', label: 'Sem lição' },
            { id: 'em_validacao', label: 'Em validação' },
            { id: 'formalizada', label: 'Formalizada' },
            { id: 'assertivo', label: 'Assertivos' },
          ].map((f) => (
            <TouchableOpacity
              key={f.id}
              style={[
                estilosComuns.chip,
                filtro === f.id && estilosComuns.chipAtivo,
                { marginRight: 6 },
              ]}
              onPress={() => setFiltro(f.id as typeof filtro)}
            >
              <Text style={[estilosComuns.chipTexto, filtro === f.id && estilosComuns.chipTextoAtivo]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
          {[
            { id: 'recentes', label: '↓ Mais novos' },
            { id: 'antigas', label: '↑ Mais antigos' },
            { id: 'empresa', label: 'A–Z Empresa' },
            { id: 'desvio', label: 'Maior desvio' },
          ].map((ord) => (
            <TouchableOpacity
              key={ord.id}
              style={[
                estilosComuns.chip,
                ordenacao === ord.id && estilosComuns.chipAtivo,
                { marginRight: 6 },
              ]}
              onPress={() => setOrdenacao(ord.id as typeof ordenacao)}
            >
              <Text style={[estilosComuns.chipTexto, ordenacao === ord.id && estilosComuns.chipTextoAtivo]}>
                {ord.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
          </View>
        )}
      </View>

      {indicadoresVisiveis.map((ind) => (
        <View key={ind.execucao_id} style={estilosComuns.card}>
          <View style={estilosComuns.linhaEntre}>
            <Text style={estilosComuns.badge}>#{ind.solicitacao_codigo}</Text>
            <Text style={styles.tagEstado}>
              {ind.esforco_assertivo ? 'Assertivo' : 'Com desvio'}
            </Text>
          </View>
          <Text style={styles.cardTituloItem}>
            {ind.empresa_nome} — {ind.servico_slug}
          </Text>
          <Text style={styles.cardDetalhe}>
            Esforço: {formatarHoras(ind.horas_estimadas)} vs {formatarHoras(ind.horas_realizadas)} (Desvio:{' '}
            {formatarDesvio(ind.desvio_esforco)})
          </Text>
          {exibeCustos && ind.custo_estimado != null && ind.custo_realizado != null ? (
            <Text style={styles.precoDestaque}>
              Custo: {formatarDinheiro(ind.custo_estimado)} vs {formatarDinheiro(ind.custo_realizado)}
            </Text>
          ) : null}

          {ind.licao_resumo ? (
            <View style={styles.caixaLicao}>
              <Text style={styles.licaoTexto}>
                💡 {ind.licao_resumo} ({ind.licao_estado})
              </Text>
              {ind.licao_estado === 'em_validacao' && podeFormalizar && ind.licao_id ? (
                <TouchableOpacity
                  style={[estilosComuns.botaoPrimario, { marginTop: 8 }]}
                  onPress={() => void aoFormalizarLicao(ind.licao_id!)}
                >
                  <Text style={estilosComuns.textoBotaoPrimario}>Formalizar Lição</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <View style={styles.caixaLicao}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                {[
                  'Calibrar equipamento antes do lote',
                  'Padronizar fixação para reduzir setup',
                  'Validar modelo CAD antes de orçar',
                  'Ajustar estimativa pela complexidade da peça',
                ].map((sugestao) => (
                  <TouchableOpacity
                    key={sugestao}
                    style={[
                      estilosComuns.chip,
                      resumos[ind.execucao_id] === sugestao && estilosComuns.chipAtivo,
                      { marginRight: 6 },
                    ]}
                    onPress={() => setResumos((a) => ({ ...a, [ind.execucao_id]: sugestao }))}
                  >
                    <Text
                      style={[
                        estilosComuns.chipTexto,
                        resumos[ind.execucao_id] === sugestao && estilosComuns.chipTextoAtivo,
                      ]}
                    >
                      {sugestao}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TextInput
                style={estilosComuns.input}
                value={resumos[ind.execucao_id] ?? ''}
                onChangeText={(txt) => setResumos((a) => ({ ...a, [ind.execucao_id]: txt }))}
                placeholder="Registrar lição aprendida (mín. 5 caracteres)..."
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                {['fixacao', 'cad', 'tolerancia', 'calibracao', 'retrabalho', 'escopo', 'prazo', 'equipamento'].map(
                  (tag) => {
                    const atuais = (assuntos[ind.execucao_id] ?? '')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    const ativo = atuais.includes(tag);
                    return (
                      <TouchableOpacity
                        key={tag}
                        style={[estilosComuns.chip, ativo && estilosComuns.chipAtivo, { marginRight: 6 }]}
                        onPress={() => {
                          const prox = ativo ? atuais.filter((t) => t !== tag) : [...atuais, tag];
                          setAssuntos((a) => ({ ...a, [ind.execucao_id]: prox.join(', ') }));
                        }}
                      >
                        <Text style={[estilosComuns.chipTexto, ativo && estilosComuns.chipTextoAtivo]}>
                          {ativo ? `✓ ${tag}` : `+ ${tag}`}
                        </Text>
                      </TouchableOpacity>
                    );
                  },
                )}
              </ScrollView>
              <TextInput
                style={[estilosComuns.input, { marginTop: 6 }]}
                value={assuntos[ind.execucao_id] ?? ''}
                onChangeText={(txt) => setAssuntos((a) => ({ ...a, [ind.execucao_id]: txt }))}
                placeholder="Assuntos separados por vírgula..."
              />
              <TouchableOpacity
                style={[estilosComuns.botaoPrimario, { marginTop: 8 }]}
                onPress={async () => {
                  const lista = (assuntos[ind.execucao_id] ?? '')
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const ok = await aoCriarLicao(
                    ind.execucao_id,
                    resumos[ind.execucao_id] ?? '',
                    lista,
                  );
                  if (ok) {
                    setResumos((a) => ({ ...a, [ind.execucao_id]: '' }));
                    setAssuntos((a) => ({ ...a, [ind.execucao_id]: '' }));
                  }
                }}
              >
                <Text style={estilosComuns.textoBotaoPrimario}>Salvar Lição</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gradeKpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  cardKpi: {
    width: '48%',
    backgroundColor: CORES.branco,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: CORES.borda,
  },
  kpiValor: { fontSize: 18, fontWeight: '900', color: CORES.azulEscuro },
  kpiRotulo: { fontSize: 11, fontWeight: '700', color: CORES.textoSecundario, marginTop: 2 },
  linhaPizza: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  svgContainer: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centroPizza: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  anelNativo: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 7,
    borderColor: CORES.azulPrincipal,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CORES.fundoClaro,
  },
  centroValor: { fontSize: 16, fontWeight: '900', color: CORES.azulEscuro },
  centroRotulo: { fontSize: 9.5, fontWeight: '700', color: CORES.textoSecundario },
  itemLegenda: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pontoCor: { width: 9, height: 9, borderRadius: 5 },
  legendaTexto: { flex: 1, fontSize: 11.5, color: CORES.textoPrincipal, fontWeight: '700' },
  legendaValor: { fontSize: 11.5, color: CORES.azulEscuro, fontWeight: '800' },
  areaColunas: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 132,
    paddingTop: 10,
    borderBottomWidth: 1,
    borderBottomColor: CORES.borda,
    gap: 6,
  },
  colunaItem: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  valorTopoColuna: { fontSize: 9.5, fontWeight: '800', color: CORES.azulEscuro, marginBottom: 4 },
  barraDupla: { width: 12, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  rotuloBaseColuna: { fontSize: 9.5, fontWeight: '700', color: CORES.textoSecundario, marginTop: 4 },
  legendaMini: { fontSize: 10.5, fontWeight: '700', color: CORES.textoSecundario },
  trilhoBarra: { height: 8, backgroundColor: '#E2E8F0', borderRadius: 999, overflow: 'hidden', marginTop: 4 },
  preenchimentoBarra: { height: '100%', borderRadius: 999, backgroundColor: CORES.azulPrincipal },
  linkLimpar: { fontSize: 12, fontWeight: '800', color: CORES.vermelho },
  tagEstado: {
    fontSize: 10.5,
    fontWeight: '800',
    color: CORES.azulPrincipal,
    backgroundColor: CORES.fundoClaro,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cardTituloItem: { fontSize: 14, fontWeight: '800', color: CORES.azulEscuro, marginTop: 6 },
  cardDetalhe: { fontSize: 12, color: CORES.textoSecundario, marginTop: 2 },
  precoDestaque: { fontSize: 13, fontWeight: '800', color: CORES.verde, marginTop: 4 },
  caixaLicao: {
    marginTop: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: CORES.borda,
  },
  licaoTexto: { fontSize: 12.5, color: CORES.azulEscuro, fontWeight: '700' },
  resultadoRec: {
    marginTop: 8,
    fontSize: 12.5,
    fontWeight: '800',
    color: CORES.azulPrincipal,
    backgroundColor: '#F0F9FF',
    padding: 8,
    borderRadius: 8,
  },
  insightBox: {
    backgroundColor: CORES.fundoClaro,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: CORES.borda,
  },
  insightTitulo: { fontSize: 12, fontWeight: '800', color: CORES.azulEscuro },
  insightTexto: { fontSize: 12, color: CORES.texto, marginTop: 2, lineHeight: 17 },
  dropdownBtn: {
    backgroundColor: CORES.fundoClaro,
    borderWidth: 1,
    borderColor: CORES.borda,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dropdownBtnTexto: { fontSize: 11, fontWeight: '700', color: CORES.azulEscuro },
  dropdownMenu: {
    backgroundColor: CORES.branco,
    borderWidth: 1,
    borderColor: CORES.borda,
    borderRadius: 8,
    marginTop: 6,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: CORES.borda,
  },
  dropdownItemAtivo: { backgroundColor: '#eff6ff' },
  dropdownItemTexto: { fontSize: 12, color: CORES.texto },
});
