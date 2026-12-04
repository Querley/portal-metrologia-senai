import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { correspondeBusca } from '@lib/busca-e-filtros';
import { idiomasPublicos, rotulosIdiomaPublico, type IdiomaPublico } from '@lib/idioma-publico';
import { CORES, estilosComuns } from '../../theme';
import { resolverUrlMidia } from '../../utils/midiaUrl';
import type { AnexoSelecionadoMobile } from '../../utils/selecionarDocumentos';
import { selecionarMidiaCmsMobile } from '../../utils/selecionarMidiaCms';
import { VideoAutoPlayMudo } from '../VideoPlayerMidia';

export type CorpoCms = {
  texto?: string;
  midia_url?: string;
  midia_tipo?: 'imagem' | 'video';
  midia_alt?: string;
  midias?: Array<{ src: string; tipo: 'imagem' | 'video'; alt: string; legenda: string }>;
  itens?: Array<{ tipo: string; data: string; titulo: string; resumo: string }>;
  setores?: Array<{ slug: string; midias: Array<{ src: string; tipo: 'imagem' | 'video'; alt: string; legenda: string }> }>;
};

export type VersaoCmsItem = {
  id: string;
  numero: number;
  idioma: IdiomaPublico;
  titulo: string;
  corpo: CorpoCms;
  criada_em: string;
  publicada: boolean;
  estado_revisao: 'rascunho' | 'em_validacao' | 'aprovada' | 'devolvida';
  decisao_justificativa?: string | null;
};

export type ConteudoCms = {
  id: string;
  chave: string;
  tipo: string;
  estado: 'rascunho' | 'publicado' | 'arquivado';
  publicacoes: Partial<
    Record<IdiomaPublico, { versao_id: string; numero: number; titulo: string; corpo: CorpoCms; publicada_em: string }>
  >;
  versoes: VersaoCmsItem[];
};

const ORDEM_SECOES_INICIO = [
  'inicio.hero',
  'inicio.diferencial',
  'inicio.estrutura',
  'inicio.setores',
  'inicio.acontecimentos',
  'inicio.chamada',
];

const ROTULOS_SECAO: Record<string, string> = {
  'inicio.hero': 'Capa Principal (Hero)',
  'inicio.diferencial': 'Diferencial Técnico',
  'inicio.estrutura': 'Estrutura do Centro',
  'inicio.setores': 'Setores Industriais',
  'inicio.acontecimentos': 'Acontecimentos',
  'inicio.chamada': 'Chamada Final (CTA)',
};

function rotuloEstadoRevisao(estado: string): string {
  return (
    {
      rascunho: 'Rascunho',
      em_validacao: 'Aguardando Administrador',
      aprovada: 'Aprovada',
      devolvida: 'Devolvida',
    }[estado] ?? estado
  );
}

function urlMidiaSegura(url?: string): string | undefined {
  const limpa = (url ?? '').trim();
  if (!limpa) return undefined;
  if (limpa.startsWith('/') || /^https?:\/\//i.test(limpa)) {
    return resolverUrlMidia(limpa);
  }
  return undefined;
}

export function CmsTab({
  conteudos,
  aoSalvarRascunho,
  aoExecutarAcao,
  aoEnviarMidia,
}: {
  conteudos: ConteudoCms[];
  aoSalvarRascunho: (payload: {
    chave: string;
    tipo: string;
    idioma: IdiomaPublico;
    titulo: string;
    corpo: CorpoCms;
  }) => Promise<string | boolean>;
  aoExecutarAcao: (
    versaoId: string,
    acao: 'enviar' | 'aprovar' | 'devolver' | 'publicar',
    justificativa?: string,
  ) => Promise<void>;
  aoEnviarMidia?: (
    chave: string,
    idioma: IdiomaPublico,
    arquivo: AnexoSelecionadoMobile,
  ) => Promise<{ url: string; tipo: 'imagem' | 'video' } | null>;
}) {
  const [idioma, setIdioma] = useState<IdiomaPublico>('pt-BR');
  const [selecionadoId, setSelecionadoId] = useState('');
  const [versaoAtivaId, setVersaoAtivaId] = useState('');
  const [chave, setChave] = useState('');
  const [tipo, setTipo] = useState('secao');
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [midiaUrl, setMidiaUrl] = useState('');
  const [midiaTipo, setMidiaTipo] = useState<'imagem' | 'video'>('imagem');
  const [midiaAlt, setMidiaAlt] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const [enviandoMidia, setEnviandoMidia] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<'todos' | 'publicado' | 'pendentes' | 'incompletos'>('todos');

  const selecionado = conteudos.find((c) => c.id === selecionadoId);
  const versaoAtiva = selecionado?.versoes.find((v) => v.id === versaoAtivaId);

  const secoesInicio = useMemo(() => {
    const ordenadas = ORDEM_SECOES_INICIO.map((ch) => conteudos.find((c) => c.chave === ch)).filter(
      (c): c is ConteudoCms => Boolean(c),
    );
    return ordenadas.length > 0 ? ordenadas : conteudos.slice(0, 6);
  }, [conteudos]);

  const publicadas = conteudos.filter((c) => c.estado === 'publicado').length;
  const completas = conteudos.filter((c) => idiomasPublicos.every((cod) => Boolean(c.publicacoes?.[cod]))).length;
  const pendentes = conteudos.flatMap((c) => c.versoes ?? []).filter((v) => v.estado_revisao === 'em_validacao').length;

  const visiveis = useMemo(() => {
    return conteudos.filter((item) => {
      const temPendente = (item.versoes ?? []).some((v) => v.estado_revisao === 'em_validacao');
      if (filtro === 'publicado' && item.estado !== 'publicado') return false;
      if (filtro === 'pendentes' && !temPendente) return false;
      if (filtro === 'incompletos' && idiomasPublicos.every((cod) => Boolean(item.publicacoes?.[cod]))) {
        return false;
      }
      const titulosPub = Object.values(item.publicacoes ?? {})
        .map((p) => p?.titulo ?? '')
        .join(' ');
      return correspondeBusca(busca, item.chave, item.tipo, item.estado, titulosPub);
    });
  }, [busca, conteudos, filtro]);

  function carregarCampos(item: ConteudoCms, cod: IdiomaPublico) {
    const v =
      (item.versoes ?? []).find((reg) => reg.idioma === cod) ??
      item.publicacoes?.[cod];
    const corpo = v?.corpo ?? {};
    setSelecionadoId(item.id);
    setVersaoAtivaId(v && 'id' in v ? v.id : '');
    setIdioma(cod);
    setChave(item.chave);
    setTipo(item.tipo);
    setTitulo(v?.titulo ?? '');
    setTexto(corpo.texto ?? '');
    setMidiaUrl(corpo.midia_url ?? '');
    setMidiaTipo(corpo.midia_tipo ?? 'imagem');
    setMidiaAlt(corpo.midia_alt ?? '');
    setJustificativa('');
  }

  function trocarIdioma(cod: IdiomaPublico) {
    if (selecionado) carregarCampos(selecionado, cod);
    else setIdioma(cod);
  }

  async function escolherEEnviarMidia() {
    if (!aoEnviarMidia || !chave.trim() || enviandoMidia) return;
    const arquivo = await selecionarMidiaCmsMobile();
    if (!arquivo) return;
    setEnviandoMidia(true);
    try {
      const resultado = await aoEnviarMidia(chave.trim(), idioma, arquivo);
      if (resultado) {
        setMidiaUrl(resultado.url);
        setMidiaTipo(resultado.tipo);
      }
    } finally {
      setEnviandoMidia(false);
    }
  }

  async function salvarRascunho() {
    if (!chave.trim() || titulo.trim().length < 3 || texto.trim().length < 5) return;
    const corpo: CorpoCms = { texto: texto.trim() };
    if (midiaUrl.trim()) {
      corpo.midia_url = midiaUrl.trim();
      corpo.midia_tipo = midiaTipo;
      corpo.midia_alt = midiaAlt.trim() || titulo.trim();
    }
    const existente = selecionado?.versoes.find((v) => v.idioma === idioma)?.corpo;
    if (existente?.midias) corpo.midias = existente.midias;
    if (existente?.itens) corpo.itens = existente.itens;
    if (existente?.setores) corpo.setores = existente.setores;

    const resultado = await aoSalvarRascunho({
      chave: chave.trim(),
      tipo: tipo.trim() || 'secao',
      idioma,
      titulo: titulo.trim(),
      corpo,
    });
    if (typeof resultado === 'string' && resultado) {
      setVersaoAtivaId(resultado);
    }
  }

  return (
    <View>
      {/* KPIs clicáveis */}
      <View style={styles.gradeKpis}>
        {[
          { id: 'todos' as const, rotulo: 'Conteúdos', valor: conteudos.length },
          { id: 'publicado' as const, rotulo: 'Publicados', valor: publicadas },
          { id: 'pendentes' as const, rotulo: 'Aguardando decisão', valor: pendentes },
          { id: 'incompletos' as const, rotulo: '3 idiomas prontos', valor: completas },
        ].map((k) => (
          <TouchableOpacity
            key={k.id}
            style={[
              styles.cardKpi,
              filtro === k.id && { borderColor: CORES.azulPrincipal, borderWidth: 2 },
            ]}
            onPress={() => setFiltro((atual) => (atual === k.id ? 'todos' : k.id))}
          >
            <Text style={styles.kpiValor}>{k.valor}</Text>
            <Text style={styles.kpiRotulo}>{k.rotulo}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Prévia Clicável da Página Inicial (espelho visual da versão Web) */}
      <View style={estilosComuns.card}>
        <Text style={estilosComuns.badge}>ACESSO EXCLUSIVO DO ADMINISTRADOR</Text>
        <Text style={estilosComuns.tituloSecao}>Prévia clicável da página inicial</Text>
        <Text style={styles.subtitulo}>
          Selecione o idioma e toque diretamente na seção que deseja editar. O card abaixo atualiza ao vivo enquanto você digita.
        </Text>

        {/* Seletor de idioma da prévia */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
          {idiomasPublicos.map((cod) => (
            <TouchableOpacity
              key={cod}
              style={[estilosComuns.chip, idioma === cod && estilosComuns.chipAtivo, { marginRight: 6 }]}
              onPress={() => trocarIdioma(cod)}
            >
              <Text style={[estilosComuns.chipTexto, idioma === cod && estilosComuns.chipTextoAtivo]}>
                {rotulosIdiomaPublico[cod]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Moldura estilo navegador da Página Inicial */}
        <View style={styles.molduraSite}>
          <View style={styles.barraSite}>
            <Text style={styles.barraSiteTitulo}>Centro de Excelência em Metrologia</Text>
            <Text style={styles.barraSiteNav}>Início · Serviços · Novidades · Equipamentos</Text>
          </View>

          {secoesInicio.length === 0 ? (
            <Text style={styles.vazio}>Nenhuma seção pública carregada.</Text>
          ) : (
            <View style={{ gap: 10 }}>
              {secoesInicio.map((item) => {
                const pub =
                  item.publicacoes?.[idioma] ??
                  item.publicacoes?.['pt-BR'] ??
                  (item.versoes ?? []).find((v) => v.idioma === idioma) ??
                  item.versoes?.[0];
                const editando = item.id === selecionadoId;
                const tituloPrevia = editando ? titulo || 'Sem título' : pub?.titulo ?? 'Sem título';
                const textoPrevia = editando ? texto || 'Sem texto publicado.' : pub?.corpo?.texto ?? 'Sem texto publicado.';
                const urlPrevia = urlMidiaSegura(editando ? midiaUrl : pub?.corpo?.midia_url);
                const tipoPrevia = editando ? midiaTipo : pub?.corpo?.midia_tipo ?? 'imagem';

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.secaoMiniatura, editando && styles.secaoMiniaturaAtiva]}
                    onPress={() => carregarCampos(item, idioma)}
                  >
                    <View style={estilosComuns.linhaEntre}>
                      <Text style={styles.secaoChave}>
                        {ROTULOS_SECAO[item.chave] ?? item.chave}
                      </Text>
                      <Text style={styles.secaoTagEditar}>
                        {editando ? '● Editando' : '✏️ Editar'}
                      </Text>
                    </View>
                    <Text style={styles.secaoTitulo}>{tituloPrevia}</Text>
                    <Text style={styles.secaoTexto} numberOfLines={3}>
                      {textoPrevia}
                    </Text>

                    {urlPrevia && (
                      <View style={styles.midiaMiniaturaWrap}>
                        {tipoPrevia === 'video' ? (
                          <VideoAutoPlayMudo src={urlPrevia} rotulo={tituloPrevia} />
                        ) : (
                          <Image
                            source={{ uri: urlPrevia }}
                            resizeMode="cover"
                            accessibilityLabel={tituloPrevia}
                            style={{ width: '100%', height: '100%' }}
                          />
                        )}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Editor Visual da Seção Selecionada */}
      {selecionado && (
        <View style={estilosComuns.card}>
          <View style={estilosComuns.linhaEntre}>
            <View style={{ flex: 1 }}>
              <Text style={estilosComuns.badge}>{chave} · {rotulosIdiomaPublico[idioma]}</Text>
              <Text style={estilosComuns.tituloSecao}>Editor da seção</Text>
            </View>
            <TouchableOpacity onPress={() => setSelecionadoId('')}>
              <Text style={styles.linkFechar}>✕ Fechar</Text>
            </TouchableOpacity>
          </View>

          <Text style={estilosComuns.rotuloCampo}>Título</Text>
          <TextInput style={estilosComuns.input} value={titulo} onChangeText={setTitulo} />

          <Text style={estilosComuns.rotuloCampo}>Texto de apresentação</Text>
          <TextInput
            style={[estilosComuns.input, { minHeight: 88, textAlignVertical: 'top' }]}
            multiline
            value={texto}
            onChangeText={setTexto}
          />

          <Text style={estilosComuns.rotuloCampo}>Mídia desta seção (imagem até 20 MB ou vídeo até 80 MB)</Text>
          {aoEnviarMidia && (
            <TouchableOpacity
              style={[estilosComuns.botaoSecundario, { marginTop: 6, marginBottom: 6 }]}
              disabled={enviandoMidia}
              onPress={() => void escolherEEnviarMidia()}
            >
              <Text style={estilosComuns.textoBotaoSecundario}>
                {enviandoMidia ? 'Enviando mídia...' : '📤 Enviar imagem ou vídeo'}
              </Text>
            </TouchableOpacity>
          )}
          <TextInput
            style={estilosComuns.input}
            value={midiaUrl}
            onChangeText={setMidiaUrl}
            placeholder="/imagens/... ou https://..."
          />

          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {(['imagem', 'video'] as const).map((t) => (
              <TouchableOpacity
                key={t}
                style={[estilosComuns.chip, midiaTipo === t && estilosComuns.chipAtivo]}
                onPress={() => setMidiaTipo(t)}
              >
                <Text style={[estilosComuns.chipTexto, midiaTipo === t && estilosComuns.chipTextoAtivo]}>
                  {t === 'imagem' ? '🖼️ Imagem' : '🎬 Vídeo'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[estilosComuns.botaoPrimario, { marginTop: 12 }]}
            onPress={() => void salvarRascunho()}
          >
            <Text style={estilosComuns.textoBotaoPrimario}>Salvar rascunho</Text>
          </TouchableOpacity>

          {versaoAtiva && (
            <View style={styles.painelFluxo}>
              <Text style={styles.fluxoTitulo}>
                Versão ativa: v{versaoAtiva.numero} • {rotuloEstadoRevisao(versaoAtiva.estado_revisao)}
                {versaoAtiva.publicada ? ' • Publicada' : ''}
              </Text>
              {versaoAtiva.decisao_justificativa && (
                <Text style={styles.fluxoMotivo}>Motivo: {versaoAtiva.decisao_justificativa}</Text>
              )}

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {(versaoAtiva.estado_revisao === 'rascunho' || versaoAtiva.estado_revisao === 'devolvida') && (
                  <TouchableOpacity
                    style={estilosComuns.botaoSecundario}
                    onPress={() => void aoExecutarAcao(versaoAtiva.id, 'enviar')}
                  >
                    <Text style={estilosComuns.textoBotaoSecundario}>Enviar p/ aprovação</Text>
                  </TouchableOpacity>
                )}
                {versaoAtiva.estado_revisao === 'em_validacao' && (
                  <>
                    <TouchableOpacity
                      style={estilosComuns.botaoPrimario}
                      onPress={() => void aoExecutarAcao(versaoAtiva.id, 'aprovar')}
                    >
                      <Text style={estilosComuns.textoBotaoPrimario}>Aprovar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[estilosComuns.botaoSecundario, { borderColor: CORES.perigo }]}
                      onPress={() => void aoExecutarAcao(versaoAtiva.id, 'devolver', justificativa)}
                    >
                      <Text style={[estilosComuns.textoBotaoSecundario, { color: CORES.perigo }]}>
                        Devolver
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
                {versaoAtiva.estado_revisao === 'aprovada' && (
                  <TouchableOpacity
                    style={[estilosComuns.botaoPrimario, { backgroundColor: CORES.sucesso }]}
                    onPress={() => void aoExecutarAcao(versaoAtiva.id, 'publicar')}
                  >
                    <Text style={estilosComuns.textoBotaoPrimario}>Publicar no site</Text>
                  </TouchableOpacity>
                )}
              </View>

              {versaoAtiva.estado_revisao === 'em_validacao' && (
                <TextInput
                  style={[estilosComuns.input, { marginTop: 8 }]}
                  value={justificativa}
                  onChangeText={setJustificativa}
                  placeholder="Motivo caso devolva (mín. 5 caracteres)..."
                />
              )}
            </View>
          )}

          {/* Histórico versionado */}
          {(selecionado.versoes ?? []).length > 0 && (
            <View style={{ marginTop: 12 }}>
              <Text style={estilosComuns.rotuloCampo}>Histórico versionado:</Text>
              {selecionado.versoes.slice(0, 6).map((v) => (
                <TouchableOpacity
                  key={v.id}
                  style={styles.itemHistorico}
                  onPress={() => {
                    setVersaoAtivaId(v.id);
                    setIdioma(v.idioma);
                    setTitulo(v.titulo);
                    setTexto(v.corpo?.texto ?? '');
                    setMidiaUrl(v.corpo?.midia_url ?? '');
                    setMidiaTipo(v.corpo?.midia_tipo ?? 'imagem');
                    setMidiaAlt(v.corpo?.midia_alt ?? '');
                  }}
                >
                  <Text style={styles.itemHistoricoTexto}>
                    v{v.numero} · {rotulosIdiomaPublico[v.idioma]} · {rotuloEstadoRevisao(v.estado_revisao)}
                    {v.publicada ? ' · publicada' : ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Inventário completo das seções */}
      <View style={estilosComuns.card}>
        <Text style={estilosComuns.tituloSecao}>Inventário das seções ({visiveis.length})</Text>
        <TextInput
          style={[estilosComuns.input, { marginTop: 8, marginBottom: 8 }]}
          value={busca}
          onChangeText={setBusca}
          placeholder="Pesquisar chave, título ou seção..."
        />
        {visiveis.map((item) => {
          const pub = item.publicacoes?.[idioma] ?? item.publicacoes?.['pt-BR'] ?? item.versoes?.[0];
          const thumb = urlMidiaSegura(pub?.corpo?.midia_url);
          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.itemInventario,
                item.id === selecionadoId && { borderColor: CORES.azulPrincipal, borderWidth: 2 },
              ]}
              onPress={() => carregarCampos(item, idioma)}
            >
              {thumb && (
                <View style={styles.thumbInventario}>
                  <Image source={{ uri: thumb }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.secaoChave}>{item.chave}</Text>
                <Text style={styles.itemTitulo} numberOfLines={1}>
                  {pub?.titulo ?? 'Sem título publicado'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
                  {idiomasPublicos.map((cod) => {
                    const ok = Boolean(item.publicacoes?.[cod]);
                    return (
                      <Text key={cod} style={[styles.badgeIdioma, ok && styles.badgeIdiomaOk]}>
                        {cod.toUpperCase()}
                      </Text>
                    );
                  })}
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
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
  subtitulo: { fontSize: 12, color: CORES.textoSuave, marginTop: 4, lineHeight: 17 },
  molduraSite: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: CORES.borda,
    backgroundColor: '#f4f8fb',
    padding: 10,
    marginTop: 4,
  },
  barraSite: {
    backgroundColor: CORES.azulEscuro,
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  barraSiteTitulo: { fontSize: 13, fontWeight: '800', color: CORES.branco },
  barraSiteNav: { fontSize: 10, color: '#cfe4f3', marginTop: 2 },
  secaoMiniatura: {
    backgroundColor: CORES.branco,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: CORES.borda,
    padding: 10,
  },
  secaoMiniaturaAtiva: {
    borderColor: CORES.azulPrincipal,
    borderWidth: 2,
    backgroundColor: '#f2f8fc',
  },
  secaoChave: { fontSize: 11, fontWeight: '700', color: CORES.azulPrincipal },
  secaoTagEditar: { fontSize: 11, fontWeight: '700', color: CORES.azulEscuro },
  secaoTitulo: { fontSize: 14, fontWeight: '800', color: CORES.azulEscuro, marginTop: 3 },
  secaoTexto: { fontSize: 12, color: CORES.textoSuave, marginTop: 3, lineHeight: 17 },
  midiaMiniaturaWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#061f30',
    marginTop: 8,
  },
  linkFechar: { fontSize: 12, fontWeight: '700', color: CORES.textoSuave },
  painelFluxo: {
    marginTop: 12,
    padding: 10,
    borderRadius: 8,
    backgroundColor: CORES.fundoClaro,
    borderWidth: 1,
    borderColor: CORES.borda,
  },
  fluxoTitulo: { fontSize: 12, fontWeight: '700', color: CORES.azulEscuro },
  fluxoMotivo: { fontSize: 12, color: CORES.perigo, marginTop: 4 },
  itemHistorico: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: CORES.fundoClaro,
    borderWidth: 1,
    borderColor: CORES.borda,
    marginTop: 4,
  },
  itemHistoricoTexto: { fontSize: 11, color: CORES.texto, fontWeight: '600' },
  itemInventario: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: CORES.borda,
    marginBottom: 8,
    backgroundColor: CORES.branco,
  },
  thumbInventario: {
    width: 64,
    height: 46,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#061f30',
  },
  itemTitulo: { fontSize: 13, fontWeight: '700', color: CORES.azulEscuro, marginTop: 1 },
  badgeIdioma: {
    fontSize: 10,
    fontWeight: '700',
    color: CORES.textoSuave,
    backgroundColor: CORES.fundoClaro,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeIdiomaOk: {
    color: CORES.sucesso,
    backgroundColor: '#e6f7ed',
  },
  vazio: { fontSize: 13, color: CORES.textoSuave, paddingVertical: 8 },
});
