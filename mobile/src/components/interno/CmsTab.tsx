import React, { useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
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
  aoPublicarDireto,
  aoEnviarMidia,
}: {
  conteudos: ConteudoCms[];
  aoPublicarDireto: (payload: {
    chave: string;
    tipo: string;
    idioma: IdiomaPublico;
    titulo: string;
    corpo: CorpoCms;
  }) => Promise<boolean>;
  aoEnviarMidia?: (
    chave: string,
    idioma: IdiomaPublico,
    arquivo: AnexoSelecionadoMobile,
  ) => Promise<{ url: string; tipo: 'imagem' | 'video' } | null>;
}) {
  const [idioma, setIdioma] = useState<IdiomaPublico>('pt-BR');
  const [selecionadoId, setSelecionadoId] = useState('');
  const [chave, setChave] = useState('');
  const [tipo, setTipo] = useState('secao');
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [midiaUrl, setMidiaUrl] = useState('');
  const [midiaTipo, setMidiaTipo] = useState<'imagem' | 'video'>('imagem');
  const [midiaAlt, setMidiaAlt] = useState('');
  const [enviandoMidia, setEnviandoMidia] = useState(false);
  const [publicando, setPublicando] = useState(false);

  const selecionado = conteudos.find((c) => c.id === selecionadoId);

  const secoesInicio = useMemo(() => {
    const ordenadas = ORDEM_SECOES_INICIO.map((ch) => conteudos.find((c) => c.chave === ch)).filter(
      (c): c is ConteudoCms => Boolean(c),
    );
    return ordenadas.length > 0 ? ordenadas : conteudos.slice(0, 6);
  }, [conteudos]);

  const publicadasNoIdioma = secoesInicio.filter((c) => Boolean(c.publicacoes?.[idioma])).length;
  const completas = secoesInicio.filter((c) => idiomasPublicos.every((cod) => Boolean(c.publicacoes?.[cod]))).length;

  function carregarCampos(item: ConteudoCms, cod: IdiomaPublico) {
    const v =
      item.publicacoes?.[cod] ??
      (item.versoes ?? []).find((reg) => reg.idioma === cod);
    const corpo = v?.corpo ?? {};
    setSelecionadoId(item.id);
    setIdioma(cod);
    setChave(item.chave);
    setTipo(item.tipo);
    setTitulo(v?.titulo ?? '');
    setTexto(corpo.texto ?? '');
    setMidiaUrl(corpo.midia_url ?? '');
    setMidiaTipo(corpo.midia_tipo ?? 'imagem');
    setMidiaAlt(corpo.midia_alt ?? '');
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

  async function publicarAgora() {
    if (!chave.trim() || titulo.trim().length < 3 || texto.trim().length < 5 || publicando) return;
    const corpo: CorpoCms = { texto: texto.trim() };
    if (midiaUrl.trim()) {
      corpo.midia_url = midiaUrl.trim();
      corpo.midia_tipo = midiaTipo;
      corpo.midia_alt = midiaAlt.trim() || titulo.trim();
    }
    const existente = selecionado?.publicacoes?.[idioma]?.corpo ?? selecionado?.versoes?.[0]?.corpo;
    if (existente?.midias) corpo.midias = existente.midias;
    if (existente?.itens) corpo.itens = existente.itens;
    if (existente?.setores) corpo.setores = existente.setores;

    setPublicando(true);
    try {
      await aoPublicarDireto({
        chave: chave.trim(),
        tipo: tipo.trim() || 'secao',
        idioma,
        titulo: titulo.trim(),
        corpo,
      });
    } finally {
      setPublicando(false);
    }
  }

  return (
    <View>
      {/* KPIs diretos de publicação */}
      <View style={styles.gradeKpis}>
        {[
          { rotulo: 'Seções da Home', valor: secoesInicio.length },
          { rotulo: `Publicadas (${idioma})`, valor: publicadasNoIdioma },
          { rotulo: '3 idiomas 100%', valor: completas },
          { rotulo: 'Modo de edição', valor: selecionado ? 'Editando' : 'Pronto' },
        ].map((k) => (
          <View key={k.rotulo} style={styles.cardKpi}>
            <Text style={styles.kpiValor}>{k.valor}</Text>
            <Text style={styles.kpiRotulo}>{k.rotulo}</Text>
          </View>
        ))}
      </View>

      {/* Prévia Clicável da Página Inicial */}
      <View style={estilosComuns.card}>
        <Text style={estilosComuns.badge}>ADMINISTRADOR • PUBLICAÇÃO DIRETA</Text>
        <Text style={estilosComuns.tituloSecao}>Prévia clicável da página inicial</Text>
        <Text style={styles.subtitulo}>
          Selecione o idioma e toque em qualquer seção para editar e publicar diretamente no site.
        </Text>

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

      {/* Editor Direto da Seção Selecionada */}
      {selecionado && (
        <View style={estilosComuns.card}>
          <View style={estilosComuns.linhaEntre}>
            <View style={{ flex: 1 }}>
              <Text style={estilosComuns.badge}>{ROTULOS_SECAO[chave] ?? chave} · {rotulosIdiomaPublico[idioma]}</Text>
              <Text style={estilosComuns.tituloSecao}>Editar e publicar</Text>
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
            style={[estilosComuns.botaoPrimario, { marginTop: 14, backgroundColor: CORES.verde }]}
            disabled={publicando || titulo.trim().length < 3 || texto.trim().length < 5}
            onPress={() => void publicarAgora()}
          >
            <Text style={estilosComuns.textoBotaoPrimario}>
              {publicando ? 'Publicando...' : '🚀 Publicar no site'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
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
  vazio: { fontSize: 13, color: CORES.textoSuave, paddingVertical: 8 },
});
