import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { calcularProposta, formatarDinheiro } from '@lib/calculos';
import { correspondeBusca, formatosDataParaBusca } from '@lib/busca-e-filtros';
import type { ContextoOperacionalLaboratorio } from '@lib/chatbot-metrologia';
import type { PerfilInterno } from '@lib/contratos';
import { podeConsultarCustos } from '@lib/custos-equipamento';
import {
  podeAprovarOrcamento,
  podeDecidirOrcamento,
  podePublicarOrcamento,
} from '@lib/orcamentos-persistentes';
import { quartis } from '@lib/recomendacao';
import { servicosOficiais } from '@lib/servicos';
import type { SolicitacaoParaPreProposta } from '@lib/solicitacoes-persistentes';
import { CORES, estilosComuns } from '../../theme';
import type { CustoEquipamentoDb, EquipamentoDb } from './CustosTab';

export type ServicoCatalogoDb = { id: string; slug: string; ativo: boolean };

function dataFuturaPadrao(dias = 7): string {
  return new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
}

export function OrcamentosTab({
  contexto,
  perfil,
  servicosDb,
  equipamentosDb,
  custosDb,
  solicitacaoSelecionada,
  aoSelecionarSolicitacao,
  aoCarregarParaEdicao,
  aoSalvarPreProposta,
  aoAlterarEstado,
  aoDecidirOrcamento,
  aoPublicarComPdf,
  aoVisualizarPdf,
  aoConfirmarInicioTrabalho,
}: {
  contexto: ContextoOperacionalLaboratorio;
  perfil: PerfilInterno;
  servicosDb: ServicoCatalogoDb[];
  equipamentosDb: EquipamentoDb[];
  custosDb: CustoEquipamentoDb[];
  solicitacaoSelecionada: SolicitacaoParaPreProposta | null;
  aoSelecionarSolicitacao: (sol: SolicitacaoParaPreProposta | null) => void;
  aoCarregarParaEdicao: (versaoId: string) => Promise<{
    servicoId: string;
    equipamentoId: string;
    descricao: string;
    quantidade: string;
    horas: string;
    custosExtras: string;
    percentualLucro: string;
    destinatario: string;
    prazoPagamentoDias: number;
  } | null>;
  aoSalvarPreProposta: (payload: {
    versaoEmEdicao?: string;
    solicitacaoId: string;
    servicoId: string;
    equipamentoId: string;
    equipamentosHoras?: Array<{ equipamento_id: string; horas: number }>;
    descricao: string;
    quantidade: string;
    horas: string;
    custosExtras: string;
    percentualLucro: string;
    destinatario: string;
    prazoPagamentoDias: number;
    entregaEstimada: string;
    justificativa: string;
  }) => Promise<boolean>;
  aoAlterarEstado: (versaoId: string, acao: 'enviar' | 'aprovar') => Promise<void>;
  aoDecidirOrcamento: (versaoId: string, decisao: 'devolver' | 'rejeitar', justificativa: string) => Promise<void>;
  aoPublicarComPdf: (orc: ContextoOperacionalLaboratorio['orcamentos'][number]) => Promise<void>;
  aoVisualizarPdf: (versaoId: string) => Promise<void>;
  aoConfirmarInicioTrabalho: (versaoId: string) => Promise<void>;
}) {
  const [formAberto, setFormAberto] = useState(Boolean(solicitacaoSelecionada));
  const [versaoEmEdicao, setVersaoEmEdicao] = useState<string>('');
  const [servicoId, setServicoId] = useState(servicosDb[0]?.id ?? '');
  const [horasPorMaquina, setHorasPorMaquina] = useState<Record<string, string>>({});
  const [maquinasSelecionadasIds, setMaquinasSelecionadasIds] = useState<string[]>([]);
  const [custosExtras, setCustosExtras] = useState('0');
  const [margem, setMargem] = useState('18');
  const [quantidade, setQuantidade] = useState(String(solicitacaoSelecionada?.quantidade ?? '1'));
  const [destinatario, setDestinatario] = useState(solicitacaoSelecionada?.nome ?? '');
  const [prazoPagto, setPrazoPagto] = useState(String(solicitacaoSelecionada?.prazo_pagamento_dias ?? 30));
  const [entregaEstimada, setEntregaEstimada] = useState(dataFuturaPadrao(7));
  const [entregaEditadaManualmente, setEntregaEditadaManualmente] = useState(false);
  const [descricao, setDescricao] = useState(
    solicitacaoSelecionada?.descricao ?? 'Inspeção dimensional e emissão de laudo técnico.',
  );
  const [justificativa, setJustificativa] = useState('');
  const [erroForm, setErroForm] = useState('');
  const [salvando, setSalvando] = useState(false);

  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroMaquina, setFiltroMaquina] = useState('todas');
  const [ordenacao, setOrdenacao] = useState<'recentes' | 'antigas' | 'empresa' | 'horas'>('recentes');
  const [decisaoAbertaId, setDecisaoAbertaId] = useState('');
  const [decisaoTipo, setDecisaoTipo] = useState<'devolver' | 'rejeitar'>('devolver');
  const [justificativaDecisao, setJustificativaDecisao] = useState('');

  const exibeCustos = podeConsultarCustos(perfil);
  const podeAprovar = podeAprovarOrcamento(perfil);
  const podeDecidir = podeDecidirOrcamento(perfil);
  const podePublicar = podePublicarOrcamento(perfil);

  const equipamentosAtivos = useMemo(
    () => equipamentosDb.filter((e) => e.ativo),
    [equipamentosDb],
  );
  const servicoEfetivoId = servicoId || servicosDb[0]?.id || '';
  const idsMaquinasAtivas = useMemo(() => {
    const validos = maquinasSelecionadasIds.filter((id) => equipamentosAtivos.some((e) => e.id === id));
    if (validos.length > 0) return validos;
    return equipamentosAtivos[0]?.id ? [equipamentosAtivos[0].id] : [];
  }, [equipamentosAtivos, maquinasSelecionadasIds]);

  const custosVigentes = useMemo(() => {
    const mapa = new Map<string, CustoEquipamentoDb>();
    for (const c of custosDb) {
      if (c.vigente_ate === null && !mapa.has(c.equipamento_id)) {
        mapa.set(c.equipamento_id, c);
      }
    }
    return mapa;
  }, [custosDb]);

  useEffect(() => {
    if (!solicitacaoSelecionada) return;
    setFormAberto(true);
    setQuantidade(String(Math.max(1, Number(solicitacaoSelecionada.quantidade) || 1)));
    setDestinatario(solicitacaoSelecionada.nome ?? '');
    setPrazoPagto(String(Math.max(1, Number(solicitacaoSelecionada.prazo_pagamento_dias) || 30)));
    setDescricao(solicitacaoSelecionada.descricao ?? 'Inspeção dimensional e emissão de laudo técnico.');
    setEntregaEditadaManualmente(false);
    setErroForm('');
  }, [solicitacaoSelecionada]);

  const qtdNum = Math.max(1, Math.round(Number(quantidade) || 1));

  const equipamentosCalculados = useMemo(() => {
    return idsMaquinasAtivas.map((id) => {
      const maq = equipamentosAtivos.find((e) => e.id === id);
      const c = custosVigentes.get(id);
      const custoHora = c ? String(c.custo_hora) : '230';
      const hPorPeca = Math.max(0, Number((horasPorMaquina[id] ?? '4').replace(',', '.')) || 0);
      const hTotal = Number((hPorPeca * qtdNum).toFixed(2));
      return {
        equipamentoId: id,
        nome: maq?.nome ?? 'Equipamento',
        custoHora,
        horasPorPeca: hPorPeca,
        horasTotais: hTotal,
      };
    });
  }, [custosVigentes, equipamentosAtivos, horasPorMaquina, idsMaquinasAtivas, qtdNum]);

  const horasPorPecaNum = Number(
    equipamentosCalculados.reduce((s, e) => s + e.horasPorPeca, 0).toFixed(2),
  );
  const horasTotais = Number(
    equipamentosCalculados.reduce((s, e) => s + e.horasTotais, 0).toFixed(2),
  );
  const diasEstimadosLote = Math.max(3, Math.ceil(horasTotais / 6) + 1);

  useEffect(() => {
    if (!entregaEditadaManualmente && horasTotais > 0) {
      setEntregaEstimada(dataFuturaPadrao(diasEstimadosLote));
    }
  }, [diasEstimadosLote, entregaEditadaManualmente, horasTotais]);

  const previa = useMemo(() => {
    if (equipamentosCalculados.length === 0 || horasTotais <= 0) return null;
    try {
      return calcularProposta([
        {
          servicoId: 'previa',
          descricao: descricao || 'Serviço metrológico',
          quantidade: String(qtdNum),
          usos: equipamentosCalculados.map((e) => ({
            maquinaId: e.equipamentoId,
            horas: String(e.horasTotais),
            custoHora: e.custoHora,
          })),
          custosExtras: String(Math.max(0, Number(custosExtras.replace(',', '.')) || 0)),
          percentualLucro: String(Number(margem.replace(',', '.')) || 0),
        },
      ])[0];
    } catch {
      return null;
    }
  }, [custosExtras, descricao, equipamentosCalculados, horasTotais, margem, qtdNum]);

  const faixaQ1Q3 = useMemo(() => {
    const srvSelecionado = servicosDb.find((s) => s.id === servicoEfetivoId);
    if (!srvSelecionado) {
      return { suficiente: false, totalRegistros: 0, q1: 0, mediana: 0, q3: 0 };
    }
    const indicadoresDoServico = contexto.indicadores.filter(
      (i) => i.servico_slug === srvSelecionado.slug,
    );
    const valoresPorPeca = indicadoresDoServico
      .map((i) => {
        const sol = contexto.solicitacoes.find(
          (s) => s.codigo === i.solicitacao_codigo,
        );
        const qtdHist = Math.max(1, Number(sol?.quantidade ?? 1));
        const horasHist = Number(i.horas_realizadas ?? i.horas_estimadas ?? 0);
        return horasHist > 0 ? horasHist / qtdHist : 0;
      })
      .filter((v) => Number.isFinite(v) && v > 0);

    if (valoresPorPeca.length < 3) {
      return {
        suficiente: false,
        totalRegistros: valoresPorPeca.length,
        q1: 0,
        mediana: 0,
        q3: 0,
      };
    }
    const q = quartis(valoresPorPeca);
    return {
      suficiente: true,
      totalRegistros: valoresPorPeca.length,
      q1: q ? Number(q.q1.toFixed(2)) : 0,
      mediana: q ? Number(q.mediana.toFixed(2)) : 0,
      q3: q ? Number(q.q3.toFixed(2)) : 0,
    };
  }, [contexto.indicadores, contexto.solicitacoes, servicoEfetivoId, servicosDb]);

  const foraDaFaixaQ1Q3 =
    faixaQ1Q3.suficiente &&
    horasPorPecaNum > 0 &&
    (horasPorPecaNum < faixaQ1Q3.q1 || horasPorPecaNum > faixaQ1Q3.q3);

  const solicitacoesElegiveis = useMemo(
    () => contexto.solicitacoes.filter((s) => s.solicitacao_id && !s.tem_pre_proposta),
    [contexto.solicitacoes],
  );

  const orcamentosVisiveis = useMemo(() => {
    return contexto.orcamentos
      .filter((orc) => {
        const est = (orc.estado ?? '').trim().toLowerCase();
        if (filtroEstado === 'rascunho_devolvida') {
          if (est !== 'rascunho' && est !== 'devolvida') return false;
        } else if (filtroEstado === 'aprovada_publicada') {
          if (est !== 'aprovada' && est !== 'publicada') return false;
        } else if (filtroEstado !== 'todos' && est !== filtroEstado) {
          return false;
        }
        if (filtroMaquina !== 'todas' && orc.equipamento_nome !== filtroMaquina) return false;
        return correspondeBusca(
          busca,
          orc.solicitacao_codigo,
          `DEM-SOL-${String(orc.solicitacao_codigo).padStart(4, '0')}`,
          orc.empresa_nome,
          orc.descricao,
          orc.equipamento_nome,
          orc.estado,
          orc.destinatario,
          formatosDataParaBusca(orc.entrega_estimada),
        );
      })
      .sort((a, b) => {
        if (ordenacao === 'antigas') return Number(a.solicitacao_codigo) - Number(b.solicitacao_codigo);
        if (ordenacao === 'empresa') return a.empresa_nome.localeCompare(b.empresa_nome, 'pt-BR');
        if (ordenacao === 'horas') return Number(b.horas || 0) - Number(a.horas || 0);
        return Number(b.solicitacao_codigo) - Number(a.solicitacao_codigo);
      });
  }, [busca, contexto.orcamentos, filtroEstado, filtroMaquina, ordenacao]);

  const maquinasNosOrcamentos = useMemo(
    () => Array.from(new Set(contexto.orcamentos.map((o) => o.equipamento_nome).filter(Boolean))),
    [contexto.orcamentos],
  );

  return (
    <View>
      {/* KPIs clicáveis na aba Orçamentos */}
      <View style={styles.gradeKpis}>
        {[
          {
            rotulo: 'Rascunho / Devolv.',
            valor: contexto.orcamentos.filter((o) => {
              const e = (o.estado ?? '').trim().toLowerCase();
              return e === 'rascunho' || e === 'devolvida';
            }).length,
            filtro: 'rascunho_devolvida',
          },
          {
            rotulo: 'Em validação',
            valor: contexto.orcamentos.filter((o) => (o.estado ?? '').trim().toLowerCase() === 'em_validacao').length,
            filtro: 'em_validacao',
          },
          {
            rotulo: 'Aprov. / Publicadas',
            valor: contexto.orcamentos.filter((o) => {
              const e = (o.estado ?? '').trim().toLowerCase();
              return e === 'aprovada' || e === 'publicada';
            }).length,
            filtro: 'aprovada_publicada',
          },
          {
            rotulo: 'Aceitas',
            valor: contexto.orcamentos.filter((o) => (o.estado ?? '').trim().toLowerCase() === 'aceita').length,
            filtro: 'aceita',
          },
        ].map((k) => (
          <TouchableOpacity
            key={k.rotulo}
            style={[
              styles.cardKpi,
              filtroEstado === k.filtro && { borderColor: CORES.azulPrincipal, borderWidth: 2 },
            ]}
            onPress={() => setFiltroEstado((atual) => (atual === k.filtro ? 'todos' : k.filtro))}
          >
            <Text style={styles.kpiValor}>{k.valor}</Text>
            <Text style={styles.kpiRotulo}>{k.rotulo}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Nova Pré-proposta (Colapsável para manter UI limpa) */}
      <View style={estilosComuns.card}>
        <TouchableOpacity
          style={estilosComuns.linhaEntre}
          onPress={() => setFormAberto((a) => !a)}
        >
          <View style={{ flex: 1 }}>
            <Text style={estilosComuns.badge}>WORKFLOW COMERCIAL</Text>
            <Text style={estilosComuns.tituloSecao}>
              {versaoEmEdicao
                ? (() => {
                    const orcEd = contexto.orcamentos.find((o) => o.versao_id === versaoEmEdicao);
                    return orcEd
                      ? `Corrigir Pré-proposta #${orcEd.solicitacao_codigo} • V${orcEd.numero}`
                      : 'Corrigir Pré-proposta';
                  })()
                : 'Elaborar Nova Pré-proposta'}
            </Text>
          </View>
          <Text style={styles.linkExpandir}>{formAberto ? '▾ Fechar' : '▸ Abrir'}</Text>
        </TouchableOpacity>

        {formAberto && (
          <View style={{ marginTop: 10 }}>
            <Text style={estilosComuns.rotuloCampo}>Solicitação vinculada</Text>
            {versaoEmEdicao ? (
              (() => {
                const orcEd = contexto.orcamentos.find((o) => o.versao_id === versaoEmEdicao);
                return (
                  <View style={[styles.resumoLoteBox, { marginBottom: 8 }]}>
                    <View style={estilosComuns.linhaEntre}>
                      <Text style={[styles.resumoLoteTexto, { fontWeight: '800', flex: 1 }]}>
                        ✏️ Corrigindo #{orcEd?.solicitacao_codigo ?? '—'} • V{orcEd?.numero ?? '1'} ({orcEd?.empresa_nome ?? ''})
                      </Text>
                      <TouchableOpacity
                        onPress={() => {
                          setVersaoEmEdicao('');
                          setFormAberto(false);
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: CORES.vermelho }}>
                          ✕ Cancelar edição
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })()
            ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {solicitacoesElegiveis.length === 0 ? (
                <Text style={styles.textoVazio}>
                  Nenhuma solicitação ativada sem pré-proposta no momento.
                </Text>
              ) : (
                solicitacoesElegiveis.map((sol) => {
                  const ativo = solicitacaoSelecionada?.id === sol.id;
                  return (
                    <TouchableOpacity
                      key={sol.id}
                      style={[estilosComuns.chip, ativo && estilosComuns.chipAtivo, { marginRight: 6 }]}
                      onPress={() => {
                        aoSelecionarSolicitacao(sol);
                        setQuantidade(String(sol.quantidade || 1));
                        setDestinatario(sol.nome || '');
                        setPrazoPagto(String(sol.prazo_pagamento_dias || 30));
                        setDescricao(sol.descricao || '');
                      }}
                    >
                      <Text style={[estilosComuns.chipTexto, ativo && estilosComuns.chipTextoAtivo]}>
                        #{sol.codigo} • {sol.empresa}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
            )}

            <Text style={estilosComuns.rotuloCampo}>Serviço</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {servicosDb.map((srv) => {
                const info = servicosOficiais.find((o) => o.slug === srv.slug);
                const ativo = servicoEfetivoId === srv.id;
                return (
                  <TouchableOpacity
                    key={srv.id}
                    style={[estilosComuns.chip, ativo && estilosComuns.chipAtivo, { marginRight: 6 }]}
                    onPress={() => setServicoId(srv.id)}
                  >
                    <Text style={[estilosComuns.chipTexto, ativo && estilosComuns.chipTextoAtivo]}>
                      {info?.titulo ?? srv.slug}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={estilosComuns.rotuloCampo}>Equipamentos ZEISS (selecione 1 ou mais)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {equipamentosAtivos.map((eq) => {
                const ativo = idsMaquinasAtivas.includes(eq.id);
                return (
                  <TouchableOpacity
                    key={eq.id}
                    style={[estilosComuns.chip, ativo && estilosComuns.chipAtivo, { marginRight: 6 }]}
                    onPress={() => {
                      setMaquinasSelecionadasIds((atuais) => {
                        const base = atuais.length > 0 ? atuais : idsMaquinasAtivas;
                        if (base.includes(eq.id)) {
                          return base.length > 1 ? base.filter((id) => id !== eq.id) : base;
                        }
                        return [...base, eq.id];
                      });
                    }}
                  >
                    <Text style={[estilosComuns.chipTexto, ativo && estilosComuns.chipTextoAtivo]}>
                      {ativo ? '✓ ' : '+ '}{eq.nome}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ gap: 6, marginBottom: 8 }}>
              {equipamentosCalculados.map((item) => (
                <View key={item.equipamentoId} style={[estilosComuns.linha, { alignItems: 'center' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: CORES.azulEscuro }}>
                      {item.nome}
                    </Text>
                    {exibeCustos && (
                      <Text style={{ fontSize: 10.5, color: CORES.textoSuave }}>
                        {formatarDinheiro(Number(item.custoHora))}/h · Subtotal: {item.horasTotais}h
                      </Text>
                    )}
                  </View>
                  <View style={{ width: 115 }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: CORES.textoSuave }}>
                      Horas / peça
                    </Text>
                    <TextInput
                      style={[estilosComuns.input, { marginTop: 2 }]}
                      keyboardType="numeric"
                      value={horasPorMaquina[item.equipamentoId] ?? '4'}
                      onChangeText={(v) =>
                        setHorasPorMaquina((atual) => ({ ...atual, [item.equipamentoId]: v }))
                      }
                    />
                  </View>
                </View>
              ))}
            </View>

            <View style={{ marginBottom: 6 }}>
              <Text style={estilosComuns.rotuloCampo}>Quantidade (peças)</Text>
              <TextInput
                style={estilosComuns.input}
                keyboardType="numeric"
                value={quantidade}
                onChangeText={setQuantidade}
              />
            </View>

            <View style={styles.resumoLoteBox}>
              <Text style={styles.resumoLoteTexto}>
                ⏱️ Total do lote: <Text style={{ fontWeight: '800' }}>{horasTotais}h</Text> ({qtdNum} × {horasPorPecaNum}h/peça) · Prazo sugerido: {diasEstimadosLote} dia(s)
              </Text>
              {faixaQ1Q3.suficiente ? (
                <View style={{ marginTop: 4 }}>
                  <Text style={[styles.resumoLoteTexto, { color: foraDaFaixaQ1Q3 ? CORES.amareloAlerta : CORES.verde }]}>
                    📊 Faixa típica ({faixaQ1Q3.totalRegistros} serv.): {faixaQ1Q3.q1}h–{faixaQ1Q3.q3}h/pç (Valor típico: {faixaQ1Q3.mediana}h/pç · Lote: {(faixaQ1Q3.q1 * qtdNum).toFixed(1)}h–{(faixaQ1Q3.q3 * qtdNum).toFixed(1)}h)
                  </Text>
                  <TouchableOpacity
                    style={{ marginTop: 6, alignSelf: 'flex-start', backgroundColor: '#E0F2FE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}
                    onPress={() => {
                      const porMaquina = Number((faixaQ1Q3.mediana / Math.max(1, idsMaquinasAtivas.length)).toFixed(2));
                      setHorasPorMaquina((atual) => {
                        const prox = { ...atual };
                        for (const id of idsMaquinasAtivas) {
                          prox[id] = String(porMaquina);
                        }
                        return prox;
                      });
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: CORES.azulPrincipal }}>
                      ✨ Recomendar e aplicar ({faixaQ1Q3.mediana}h/peça)
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={[styles.resumoLoteTexto, { marginTop: 4, color: CORES.textoSuave }]}>
                  📊 Sem histórico suficiente para recomendação automática deste serviço ({faixaQ1Q3.totalRegistros}/3 registros).
                </Text>
              )}
            </View>

            {exibeCustos ? (
              <View style={[estilosComuns.linha, { marginTop: 8 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={estilosComuns.rotuloCampo}>Margem (%)</Text>
                  <TextInput
                    style={estilosComuns.input}
                    keyboardType="numeric"
                    value={margem}
                    onChangeText={setMargem}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={estilosComuns.rotuloCampo}>Extras (R$)</Text>
                  <TextInput
                    style={estilosComuns.input}
                    keyboardType="numeric"
                    value={custosExtras}
                    onChangeText={setCustosExtras}
                  />
                </View>
              </View>
            ) : null}

            <View style={[estilosComuns.linha, { marginTop: 8 }]}>
              <View style={{ flex: 1 }}>
                <Text style={estilosComuns.rotuloCampo}>Destinatário</Text>
                <TextInput
                  style={estilosComuns.input}
                  value={destinatario}
                  onChangeText={setDestinatario}
                  placeholder="Nome do cliente"
                />
              </View>
              <View style={{ width: 110 }}>
                <Text style={estilosComuns.rotuloCampo}>Pagto (dias)</Text>
                <TextInput
                  style={estilosComuns.input}
                  keyboardType="numeric"
                  value={prazoPagto}
                  onChangeText={setPrazoPagto}
                />
              </View>
            </View>

            <Text style={[estilosComuns.rotuloCampo, { marginTop: 8 }]}>Entrega estimada (AAAA-MM-DD)</Text>
            <TextInput
              style={estilosComuns.input}
              value={entregaEstimada}
              onChangeText={(txt) => {
                setEntregaEditadaManualmente(true);
                setEntregaEstimada(txt);
              }}
              placeholder="2026-12-05"
            />

            <Text style={[estilosComuns.rotuloCampo, { marginTop: 8 }]}>Descrição técnica</Text>
            <TextInput
              style={[estilosComuns.input, { minHeight: 58 }]}
              multiline
              value={descricao}
              onChangeText={setDescricao}
            />

            <Text style={[estilosComuns.rotuloCampo, { marginTop: 8 }]}>
              Justificativa {foraDaFaixaQ1Q3 ? '(obrigatória — fora da faixa típica)' : '(opcional)'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
              {[
                'Peça com geometria complexa',
                'Lote com alta repetibilidade',
                'Setup especial de fixação',
                'Escopo ampliado pelo cliente',
              ].map((mot) => (
                <TouchableOpacity
                  key={mot}
                  style={[
                    estilosComuns.chip,
                    justificativa === mot && estilosComuns.chipAtivo,
                    { marginRight: 6 },
                  ]}
                  onPress={() => setJustificativa(mot)}
                >
                  <Text
                    style={[
                      estilosComuns.chipTexto,
                      justificativa === mot && estilosComuns.chipTextoAtivo,
                    ]}
                  >
                    {mot}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TextInput
              style={[
                estilosComuns.input,
                foraDaFaixaQ1Q3 && justificativa.trim().length < 5 && { borderColor: CORES.amareloAlerta },
              ]}
              value={justificativa}
              onChangeText={setJustificativa}
              placeholder={
                foraDaFaixaQ1Q3
                  ? 'Explique o motivo de estar fora da faixa típica...'
                  : 'Observação sobre a estimativa (opcional)'
              }
            />

            {erroForm ? (
              <Text style={{ fontSize: 12, color: CORES.vermelho, fontWeight: '700', marginTop: 6 }}>
                {erroForm}
              </Text>
            ) : null}

            {exibeCustos && (
              <View style={styles.caixaResultado}>
                <Text style={styles.precoFinal}>
                  Prévia Final ({horasTotais}h): {formatarDinheiro(previa?.precoFinal ?? 0)}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[estilosComuns.botaoPrimario, { marginTop: 10 }]}
              disabled={salvando || (!versaoEmEdicao && !solicitacaoSelecionada?.solicitacao_id)}
              onPress={async () => {
                if (!versaoEmEdicao && !solicitacaoSelecionada?.solicitacao_id) return;
                if (qtdNum < 1 || horasPorPecaNum <= 0) {
                  setErroForm('Informe quantidade (>= 1) e horas por peça (> 0).');
                  return;
                }
                if (Number(custosExtras) < 0 || Number(margem) <= -100) {
                  setErroForm('Extras não pode ser negativo e margem deve ser > -100%.');
                  return;
                }
                if (foraDaFaixaQ1Q3 && justificativa.trim().length < 5) {
                  setErroForm(`Horas/peça fora da faixa Q1–Q3 (${faixaQ1Q3.q1}h–${faixaQ1Q3.q3}h). Preencha a justificativa.`);
                  return;
                }
                setErroForm('');
                setSalvando(true);
                try {
                  const ok = await aoSalvarPreProposta({
                    versaoEmEdicao: versaoEmEdicao || undefined,
                    solicitacaoId: solicitacaoSelecionada?.solicitacao_id ?? '',
                    servicoId: servicoEfetivoId,
                    equipamentoId: equipamentosCalculados[0]?.equipamentoId ?? '',
                    equipamentosHoras: equipamentosCalculados.map((e) => ({
                      equipamento_id: e.equipamentoId,
                      horas: e.horasTotais,
                    })),
                    descricao,
                    quantidade: String(qtdNum),
                    horas: String(horasTotais),
                    custosExtras,
                    percentualLucro: margem,
                    destinatario,
                    prazoPagamentoDias: Math.max(1, Number(prazoPagto) || 30),
                    entregaEstimada,
                    justificativa,
                  });
                  if (ok) {
                    setVersaoEmEdicao('');
                    setFormAberto(false);
                  }
                } finally {
                  setSalvando(false);
                }
              }}
            >
              <Text style={estilosComuns.textoBotaoPrimario}>
                {salvando
                  ? 'Salvando...'
                  : versaoEmEdicao
                    ? 'Salvar Revisão da Pré-proposta'
                    : solicitacaoSelecionada?.solicitacao_id
                      ? 'Salvar Pré-proposta no Banco'
                      : 'Selecione uma solicitação vinculada acima'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Busca e Filtros (Colapsável por padrão) */}
      <View style={estilosComuns.card}>
        <TouchableOpacity
          style={estilosComuns.linhaEntre}
          onPress={() => setFiltrosAbertos((a) => !a)}
        >
          <Text style={estilosComuns.tituloSecao}>
            🔎 Busca e Filtros ({orcamentosVisiveis.length}/{contexto.orcamentos.length})
          </Text>
          <Text style={styles.linkExpandir}>{filtrosAbertos ? '▾ Fechar' : '▸ Abrir'}</Text>
        </TouchableOpacity>
        {(busca || filtroEstado !== 'todos' || filtroMaquina !== 'todas') && (
          <TouchableOpacity
            style={{ marginTop: 4 }}
            onPress={() => {
              setBusca('');
              setFiltroEstado('todos');
              setFiltroMaquina('todas');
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
          placeholder="Buscar protocolo, empresa, máquina, status ou data..."
          placeholderTextColor={CORES.textoSuave}
        />
        <Text style={styles.rotuloFiltro}>Estado:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'rascunho', label: 'Rascunho' },
            { id: 'em_validacao', label: 'Em validação' },
            { id: 'devolvida', label: 'Devolvida' },
            { id: 'aprovada', label: 'Aprovada' },
            { id: 'publicada', label: 'Publicada' },
            { id: 'aceita', label: 'Aceita' },
            { id: 'recusada', label: 'Recusada' },
            { id: 'rejeitada', label: 'Rejeitada' },
          ].map((f) => (
            <TouchableOpacity
              key={f.id}
              style={[
                estilosComuns.chip,
                filtroEstado === f.id && estilosComuns.chipAtivo,
                { marginRight: 6 },
              ]}
              onPress={() => setFiltroEstado(f.id)}
            >
              <Text
                style={[
                  estilosComuns.chipTexto,
                  filtroEstado === f.id && estilosComuns.chipTextoAtivo,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {maquinasNosOrcamentos.length > 0 && (
          <>
            <Text style={styles.rotuloFiltro}>Máquina:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <TouchableOpacity
                style={[
                  estilosComuns.chip,
                  filtroMaquina === 'todas' && estilosComuns.chipAtivo,
                  { marginRight: 6 },
                ]}
                onPress={() => setFiltroMaquina('todas')}
              >
                <Text
                  style={[
                    estilosComuns.chipTexto,
                    filtroMaquina === 'todas' && estilosComuns.chipTextoAtivo,
                  ]}
                >
                  Todas
                </Text>
              </TouchableOpacity>
              {maquinasNosOrcamentos.map((maq) => (
                <TouchableOpacity
                  key={maq}
                  style={[
                    estilosComuns.chip,
                    filtroMaquina === maq && estilosComuns.chipAtivo,
                    { marginRight: 6 },
                  ]}
                  onPress={() => setFiltroMaquina(maq)}
                >
                  <Text
                    style={[
                      estilosComuns.chipTexto,
                      filtroMaquina === maq && estilosComuns.chipTextoAtivo,
                    ]}
                  >
                    {maq}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <Text style={styles.rotuloFiltro}>Ordenação:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {[
            { id: 'recentes', label: '↓ Mais recentes' },
            { id: 'antigas', label: '↑ Mais antigas' },
            { id: 'empresa', label: 'A–Z Empresa' },
            { id: 'horas', label: 'Maior horas' },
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
              <Text
                style={[
                  estilosComuns.chipTexto,
                  ordenacao === ord.id && estilosComuns.chipTextoAtivo,
                ]}
              >
                {ord.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
          </View>
        )}
      </View>

      <View key={`lista-${filtroEstado}-${filtroMaquina}-${ordenacao}-${busca}`}>
      {orcamentosVisiveis.length === 0 ? (
        <View style={estilosComuns.card}>
          <Text style={styles.textoVazio}>Nenhuma pré-proposta encontrada para este filtro.</Text>
          {(busca || filtroEstado !== 'todos' || filtroMaquina !== 'todas') && (
            <TouchableOpacity
              style={{ marginTop: 8 }}
              onPress={() => {
                setBusca('');
                setFiltroEstado('todos');
                setFiltroMaquina('todas');
              }}
            >
              <Text style={styles.linkExpandir}>Mostrar todas as pré-propostas</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        orcamentosVisiveis.map((orc, idx) => {
        const decidindo = decisaoAbertaId === orc.versao_id;
        const execucaoExistente = contexto.execucoes.find(
          (e) => e.solicitacao_codigo === orc.solicitacao_codigo,
        );
        return (
          <View key={`${orc.versao_id}-${idx}`} style={estilosComuns.card}>
            <View style={estilosComuns.linhaEntre}>
              <Text style={estilosComuns.badge}>
                #{orc.solicitacao_codigo} • V{orc.numero}
              </Text>
              <Text style={styles.tagEstado}>{orc.estado}</Text>
            </View>
            <Text style={styles.cardTituloItem}>
              {orc.empresa_nome} — {orc.descricao}
            </Text>
            <Text style={styles.cardDetalhe}>
              {orc.equipamento_nome} • {orc.horas}h • Entrega: {orc.entrega_estimada ?? 'A definir'}
            </Text>
            {exibeCustos && orc.preco_final != null ? (
              <Text style={styles.precoDestaque}>
                {formatarDinheiro(Number(orc.preco_final))} (Custo:{' '}
                {formatarDinheiro(Number(orc.custo_congelado ?? 0))})
              </Text>
            ) : (
              <Text style={styles.avisoRestrito}>Valores comerciais restritos</Text>
            )}
            {orc.recusa_motivo ? (
              <Text style={styles.alertaTexto}>⚠️ Motivo: {orc.recusa_motivo}</Text>
            ) : null}

            {/* Ações reais do workflow por estado e permissão */}
            <View style={[estilosComuns.linha, { marginTop: 10, flexWrap: 'wrap' }]}>
              {(orc.estado === 'rascunho' || orc.estado === 'devolvida') && (
                <>
                  <TouchableOpacity
                    style={estilosComuns.botaoSecundario}
                    onPress={async () => {
                      const dados = await aoCarregarParaEdicao(orc.versao_id);
                      if (!dados) return;
                      aoSelecionarSolicitacao(null);
                      setVersaoEmEdicao(orc.versao_id);
                      setServicoId(dados.servicoId);
                      const qtdEd = Math.max(1, Number(dados.quantidade) || 1);
                      const hPecaEd = Number(((Number(dados.horas) || 8) / qtdEd).toFixed(2));
                      setMaquinasSelecionadasIds([dados.equipamentoId]);
                      setHorasPorMaquina((atual) => ({ ...atual, [dados.equipamentoId]: String(hPecaEd) }));
                      setDescricao(dados.descricao);
                      setQuantidade(dados.quantidade);
                      setCustosExtras(dados.custosExtras);
                      setMargem(dados.percentualLucro);
                      setDestinatario(dados.destinatario);
                      setPrazoPagto(String(dados.prazoPagamentoDias));
                      setJustificativa(orc.justificativa_estimativa ?? '');
                      setFormAberto(true);
                    }}
                  >
                    <Text style={estilosComuns.textoBotaoSecundario}>Corrigir / Revisar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={estilosComuns.botaoPrimario}
                    onPress={() => void aoAlterarEstado(orc.versao_id, 'enviar')}
                  >
                    <Text style={estilosComuns.textoBotaoPrimario}>
                      {orc.estado === 'devolvida' ? 'Reenviar p/ Validação' : 'Enviar p/ Validação'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {orc.estado === 'em_validacao' && podeAprovar && (
                <TouchableOpacity
                  style={estilosComuns.botaoPrimario}
                  onPress={() => void aoAlterarEstado(orc.versao_id, 'aprovar')}
                >
                  <Text style={estilosComuns.textoBotaoPrimario}>Aprovar</Text>
                </TouchableOpacity>
              )}

              {orc.estado === 'em_validacao' && podeDecidir && (
                <TouchableOpacity
                  style={estilosComuns.botaoSecundario}
                  onPress={() => {
                    setDecisaoTipo('devolver');
                    setDecisaoAbertaId((id) => (id === orc.versao_id ? '' : orc.versao_id));
                  }}
                >
                  <Text style={estilosComuns.textoBotaoSecundario}>Devolver / Rejeitar</Text>
                </TouchableOpacity>
              )}

              {orc.estado === 'aprovada' && podePublicar && (
                <TouchableOpacity
                  style={estilosComuns.botaoPrimario}
                  onPress={() => void aoPublicarComPdf(orc)}
                >
                  <Text style={estilosComuns.textoBotaoPrimario}>Gerar PDF e Publicar</Text>
                </TouchableOpacity>
              )}

              {exibeCustos &&
                (orc.publicacao_pronta || ['publicada', 'aceita', 'recusada'].includes(orc.estado)) && (
                <TouchableOpacity
                  style={estilosComuns.botaoSecundario}
                  onPress={() => void aoVisualizarPdf(orc.versao_id)}
                >
                  <Text style={estilosComuns.textoBotaoSecundario}>📄 Ver PDF</Text>
                </TouchableOpacity>
              )}

              {orc.estado === 'aceita' && podePublicar && !execucaoExistente && (
                <TouchableOpacity
                  style={estilosComuns.botaoPrimario}
                  onPress={() => void aoConfirmarInicioTrabalho(orc.versao_id)}
                >
                  <Text style={estilosComuns.textoBotaoPrimario}>Confirmar Início do Trabalho</Text>
                </TouchableOpacity>
              )}

              {execucaoExistente && (
                <View style={styles.badgeExecucaoIniciada}>
                  <Text style={styles.badgeExecucaoTexto}>
                    ✓ Execução ({execucaoExistente.estado})
                  </Text>
                </View>
              )}
            </View>

            {decidindo && (
              <View style={styles.boxDecisao}>
                <View style={[estilosComuns.linha, { marginBottom: 6 }]}>
                  {(['devolver', 'rejeitar'] as const).map((tp) => (
                    <TouchableOpacity
                      key={tp}
                      style={[estilosComuns.chip, decisaoTipo === tp && estilosComuns.chipAtivo, { marginRight: 6 }]}
                      onPress={() => setDecisaoTipo(tp)}
                    >
                      <Text style={[estilosComuns.chipTexto, decisaoTipo === tp && estilosComuns.chipTextoAtivo]}>
                        {tp === 'devolver' ? 'Devolver' : 'Rejeitar'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={estilosComuns.input}
                  value={justificativaDecisao}
                  onChangeText={setJustificativaDecisao}
                  placeholder="Justificativa (mín. 5 caracteres)..."
                />
                <TouchableOpacity
                  style={[estilosComuns.botaoPrimario, { marginTop: 8 }]}
                  onPress={async () => {
                    await aoDecidirOrcamento(orc.versao_id, decisaoTipo, justificativaDecisao);
                    setDecisaoAbertaId('');
                    setJustificativaDecisao('');
                  }}
                >
                  <Text style={estilosComuns.textoBotaoPrimario}>Confirmar Decisão</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      })
      )}
      </View>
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
  rotuloFiltro: { fontSize: 11, fontWeight: '800', color: CORES.textoSecundario, marginTop: 8, marginBottom: 4 },
  linkLimpar: { fontSize: 12, fontWeight: '800', color: CORES.vermelho },
  linkExpandir: { fontSize: 12, fontWeight: '800', color: CORES.azulPrincipal },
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
  precoDestaque: { fontSize: 13.5, fontWeight: '900', color: CORES.verde, marginTop: 4 },
  avisoRestrito: { fontSize: 11.5, color: CORES.textoSuave, fontStyle: 'italic', marginTop: 4 },
  alertaTexto: { fontSize: 12, color: CORES.vermelho, fontWeight: '700', marginTop: 4 },
  caixaResultado: {
    marginTop: 8,
    backgroundColor: '#F0F9FF',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  precoFinal: { fontSize: 14, fontWeight: '900', color: CORES.azulEscuro },
  boxDecisao: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: CORES.borda },
  badgeExecucaoIniciada: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeExecucaoTexto: { fontSize: 12, fontWeight: '800', color: '#065F46' },
  textoVazio: { fontSize: 12.5, color: CORES.textoSuave, fontStyle: 'italic' },
  resumoLoteBox: {
    marginTop: 6,
    backgroundColor: '#F0F9FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  resumoLoteTexto: { fontSize: 12, color: CORES.azulEscuro },
});
