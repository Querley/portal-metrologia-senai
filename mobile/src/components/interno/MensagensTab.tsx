import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { correspondeBusca } from '@lib/busca-e-filtros';
import type { ConversaOperacionalLaboratorio } from '@lib/chatbot-metrologia';
import { CORES, estilosComuns } from '../../theme';

export function MensagensTab({
  conversas,
  conversaSelecionadaId,
  aoSelecionarConversa,
  textoNovaMensagem,
  aoMudarTextoMensagem,
  aoEnviarMensagem,
  aoAbrirAnexo,
}: {
  conversas: ConversaOperacionalLaboratorio[];
  conversaSelecionadaId: string;
  aoSelecionarConversa: (id: string) => void;
  textoNovaMensagem: string;
  aoMudarTextoMensagem: (texto: string) => void;
  aoEnviarMensagem: () => Promise<void>;
  aoAbrirAnexo: (bucket: 'solicitacoes' | 'mensagens', caminho: string, nome: string) => Promise<void>;
}) {
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'aguardando' | 'respondidas' | 'com_anexos'>('todas');
  const [ordenacao, setOrdenacao] = useState<'recentes' | 'antigas' | 'empresa' | 'codigo'>('recentes');

  const resumo = useMemo(() => {
    let aguardando = 0;
    let comAnexos = 0;
    let respondidas = 0;
    for (const c of conversas) {
      const ultima = c.mensagens[c.mensagens.length - 1];
      if (ultima?.autor_tipo === 'cliente') aguardando += 1;
      else if (c.mensagens.length > 0) respondidas += 1;
      if (c.mensagens.some((m) => (m.anexos?.length ?? 0) > 0)) comAnexos += 1;
    }
    return { todas: conversas.length, aguardando, respondidas, comAnexos };
  }, [conversas]);

  const conversasFiltradas = useMemo(() => {
    const filtradas = conversas.filter((conv) => {
      const ultima = conv.mensagens[conv.mensagens.length - 1];
      const temAnexos = conv.mensagens.some((m) => (m.anexos?.length ?? 0) > 0);
      if (filtro === 'aguardando' && ultima?.autor_tipo !== 'cliente') return false;
      if (filtro === 'respondidas' && (ultima?.autor_tipo === 'cliente' || conv.mensagens.length === 0)) {
        return false;
      }
      if (filtro === 'com_anexos' && !temAnexos) return false;
      const textos = conv.mensagens.map((m) => `${m.autor_nome} ${m.conteudo}`).join(' ');
      return correspondeBusca(busca, conv.codigo, conv.empresa, textos);
    });

    return [...filtradas].sort((a, b) => {
      if (ordenacao === 'empresa') return a.empresa.localeCompare(b.empresa, 'pt-BR');
      if (ordenacao === 'codigo') return b.codigo - a.codigo;
      const dataA = a.mensagens[a.mensagens.length - 1]?.criado_em ?? '';
      const dataB = b.mensagens[b.mensagens.length - 1]?.criado_em ?? '';
      return ordenacao === 'antigas' ? dataA.localeCompare(dataB) : dataB.localeCompare(dataA);
    });
  }, [busca, conversas, filtro, ordenacao]);

  const conversaAtiva =
    conversasFiltradas.find((c) => c.solicitacao_id === conversaSelecionadaId) ??
    conversasFiltradas[0] ??
    null;

  return (
    <View>
      {/* KPIs clicáveis */}
      <View style={styles.gradeKpis}>
        {[
          { id: 'todas' as const, rotulo: 'Conversas', valor: resumo.todas },
          { id: 'aguardando' as const, rotulo: 'Aguardando resp.', valor: resumo.aguardando },
          { id: 'com_anexos' as const, rotulo: 'Com anexos', valor: resumo.comAnexos },
          { id: 'respondidas' as const, rotulo: 'Respondidas', valor: resumo.respondidas },
        ].map((k) => (
          <TouchableOpacity
            key={k.id}
            style={[
              styles.cardKpi,
              filtro === k.id && { borderColor: CORES.azulPrincipal, borderWidth: 2 },
            ]}
            onPress={() => setFiltro((atual) => (atual === k.id ? 'todas' : k.id))}
          >
            <Text style={styles.kpiValor}>{k.valor}</Text>
            <Text style={styles.kpiRotulo}>{k.rotulo}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Card Separado 1: Busca, Filtragem (Colapsável) e Seletor de Conversas */}
      <View style={estilosComuns.card}>
        <TouchableOpacity
          style={estilosComuns.linhaEntre}
          onPress={() => setFiltrosAbertos((a) => !a)}
        >
          <Text style={estilosComuns.tituloSecao}>
            🔎 Busca e Filtros ({conversasFiltradas.length}/{conversas.length})
          </Text>
          <Text style={styles.linkExpandir}>{filtrosAbertos ? '▾ Fechar' : '▸ Abrir'}</Text>
        </TouchableOpacity>

        {(busca || filtro !== 'todas') && (
          <TouchableOpacity
            style={{ marginTop: 4 }}
            onPress={() => {
              setBusca('');
              setFiltro('todas');
            }}
          >
            <Text style={styles.linkLimpar}>Limpar filtros ativos</Text>
          </TouchableOpacity>
        )}

        {filtrosAbertos && (
          <View style={{ marginTop: 8 }}>
            <TextInput
              style={[estilosComuns.input, { marginBottom: 8 }]}
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar por protocolo (#), empresa ou conteúdo..."
            />

            <Text style={styles.rotuloFiltro}>Filtrar:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {[
                { id: 'todas', label: 'Todas' },
                { id: 'aguardando', label: 'Cliente aguardando' },
                { id: 'com_anexos', label: 'Com anexos' },
                { id: 'respondidas', label: 'Respondidas' },
              ].map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[estilosComuns.chip, filtro === f.id && estilosComuns.chipAtivo, { marginRight: 6 }]}
                  onPress={() => setFiltro(f.id as typeof filtro)}
                >
                  <Text style={[estilosComuns.chipTexto, filtro === f.id && estilosComuns.chipTextoAtivo]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.rotuloFiltro}>Ordenar:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {[
                { id: 'recentes', label: '↓ Mais recentes' },
                { id: 'antigas', label: '↑ Mais antigas' },
                { id: 'empresa', label: 'A–Z Empresa' },
                { id: 'codigo', label: '# Protocolo' },
              ].map((o) => (
                <TouchableOpacity
                  key={o.id}
                  style={[estilosComuns.chip, ordenacao === o.id && estilosComuns.chipAtivo, { marginRight: 6 }]}
                  onPress={() => setOrdenacao(o.id as typeof ordenacao)}
                >
                  <Text style={[estilosComuns.chipTexto, ordenacao === o.id && estilosComuns.chipTextoAtivo]}>
                    {o.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {conversasFiltradas.map((conv) => {
            const ativo = conversaAtiva?.solicitacao_id === conv.solicitacao_id;
            const ultima = conv.mensagens[conv.mensagens.length - 1];
            const aguardando = ultima?.autor_tipo === 'cliente';
            return (
              <TouchableOpacity
                key={conv.solicitacao_id}
                style={[estilosComuns.chip, ativo && estilosComuns.chipAtivo, { marginRight: 6 }]}
                onPress={() => aoSelecionarConversa(conv.solicitacao_id)}
              >
                <Text style={[estilosComuns.chipTexto, ativo && estilosComuns.chipTextoAtivo]}>
                  {aguardando ? '● ' : ''}#{conv.codigo} • {conv.empresa} ({conv.mensagens.length})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Card Separado 2: Área Exclusiva das Mensagens */}
      <View style={estilosComuns.card}>
        {conversaAtiva ? (
          <View>
            <Text style={estilosComuns.badge}>CONVERSA ATIVA</Text>
            <Text style={[estilosComuns.tituloSecao, { marginBottom: 10 }]}>
              #{conversaAtiva.codigo} • {conversaAtiva.empresa}
            </Text>
            <View style={styles.areaMensagensChat}>
              {conversaAtiva.mensagens.map((m) => (
                <View
                  key={m.id}
                  style={[
                    styles.bolhaChat,
                    m.autor_tipo === 'equipe' ? styles.bolhaUsuario : styles.bolhaAssistente,
                  ]}
                >
                  <Text style={[styles.autorBolha, m.autor_tipo === 'equipe' && { color: CORES.branco }]}>
                    {m.autor_nome} ({m.autor_tipo})
                  </Text>
                  <Text style={[styles.textoBolha, m.autor_tipo === 'equipe' && { color: CORES.branco }]}>
                    {m.conteudo}
                  </Text>
                  {m.anexos?.map((an) => (
                    <TouchableOpacity
                      key={an.id}
                      onPress={() => void aoAbrirAnexo('mensagens', an.caminho_storage ?? '', an.nome_original)}
                    >
                      <Text style={styles.fonteTag}>📎 {an.nome_original}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
            <View style={styles.caixaEntradaChat}>
              <TextInput
                style={[estilosComuns.input, { flex: 1, marginTop: 0, marginBottom: 0 }]}
                value={textoNovaMensagem}
                onChangeText={aoMudarTextoMensagem}
                onSubmitEditing={() => void aoEnviarMensagem()}
                placeholder="Responder ao cliente..."
              />
              <TouchableOpacity
                style={estilosComuns.botaoPrimario}
                onPress={() => void aoEnviarMensagem()}
              >
                <Text style={estilosComuns.textoBotaoPrimario}>Enviar</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <Text style={styles.textoVazio}>Nenhuma conversa corresponde aos filtros.</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gradeKpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  cardKpi: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: CORES.branco,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CORES.borda,
    padding: 10,
  },
  kpiValor: { fontSize: 18, fontWeight: '800', color: CORES.azulEscuro },
  kpiRotulo: { fontSize: 11, color: CORES.textoSuave, marginTop: 2 },
  linkExpandir: { fontSize: 12, fontWeight: '800', color: CORES.azulPrincipal },
  linkLimpar: { fontSize: 12, fontWeight: '800', color: CORES.vermelho },
  rotuloFiltro: { fontSize: 11, fontWeight: '700', color: CORES.textoSuave, marginBottom: 4 },
  areaMensagensChat: { gap: 8, marginBottom: 10 },
  bolhaChat: { borderRadius: 10, padding: 10, maxWidth: '92%' },
  bolhaUsuario: { alignSelf: 'flex-end', backgroundColor: CORES.azulPrincipal },
  bolhaAssistente: { alignSelf: 'flex-start', backgroundColor: CORES.fundoClaro, borderWidth: 1, borderColor: CORES.borda },
  autorBolha: { fontSize: 11, fontWeight: '700', color: CORES.azulEscuro, marginBottom: 3 },
  textoBolha: { fontSize: 13, color: CORES.texto, lineHeight: 19 },
  fonteTag: { fontSize: 11, color: CORES.azulPrincipal, fontWeight: '600', marginTop: 4 },
  caixaEntradaChat: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  textoVazio: { fontSize: 13, color: CORES.textoSuave, paddingVertical: 12 },
});
