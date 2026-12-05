import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { correspondeBusca } from '@lib/busca-e-filtros';
import { formatarDinheiro } from '@lib/calculos';
import type { PerfilInterno } from '@lib/contratos';
import { CORES, estilosComuns } from '../../theme';

export type UsuarioInternoAdmin = {
  usuario_id: string;
  nome: string;
  email?: string;
  cargo_profissional?: string;
  perfil_interno: PerfilInterno;
  em_execucao?: number;
  concluidos?: number;
  retrabalhos?: number;
};

export type ClienteAdmin = {
  empresa_id: string;
  empresa: string;
  cnpj?: string;
  bloqueada: boolean;
  motivo_bloqueio?: string | null;
  em_execucao?: number;
  valor_total?: number;
  ticket_medio?: number;
  contatos: Array<{
    usuario_id: string;
    nome: string;
    email: string;
    cargo: string;
  }>;
};

export function AdminTab({
  usuarios,
  clientes,
  aoAlterarPerfil,
  aoAlterarBloqueio,
  aoConvidarUsuario,
  aoAtualizarCliente,
  aoRemoverMembroEquipe,
}: {
  usuarios: UsuarioInternoAdmin[];
  clientes: ClienteAdmin[];
  aoAlterarPerfil: (usuarioId: string, novoPerfil: PerfilInterno) => Promise<void>;
  aoAlterarBloqueio: (empresaId: string, bloquear: boolean, motivo: string | null) => Promise<void>;
  aoConvidarUsuario: (payload: {
    nome: string;
    email: string;
    tipo: 'equipe' | 'cliente';
    empresa: string;
    cnpj: string;
    cargo: string;
  }) => Promise<boolean>;
  aoAtualizarCliente: (payload: {
    empresa_id: string;
    empresa: string;
    cnpj: string;
    contatos: Array<{ usuario_id: string; nome: string; email: string; cargo: string }>;
  }) => Promise<boolean>;
  aoRemoverMembroEquipe?: (usuarioId: string) => Promise<boolean>;
}) {
  const [subAba, setSubAba] = useState<'equipe' | 'clientes' | 'convidar'>('equipe');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtroPerfil, setFiltroPerfil] = useState<'todos' | PerfilInterno>('todos');
  const [filtroCliente, setFiltroCliente] = useState<'todos' | 'ativas' | 'bloqueadas'>('todos');

  // Bloqueio inline
  const [bloqueandoId, setBloqueandoId] = useState('');
  const [motivoBloqueio, setMotivoBloqueio] = useState('');

  // Edição inline de cliente
  const [editandoCliente, setEditandoCliente] = useState<ClienteAdmin | null>(null);

  // Convite de novo usuário
  const [convNome, setConvNome] = useState('');
  const [convEmail, setConvEmail] = useState('');
  const [convTipo, setConvTipo] = useState<'cliente' | 'equipe'>('cliente');
  const [convEmpresa, setConvEmpresa] = useState('');
  const [convCnpj, setConvCnpj] = useState('');
  const [convCargo, setConvCargo] = useState('Gestor(a)');
  const [enviandoConvite, setEnviandoConvite] = useState(false);

  // Adicionar/Remover membro direto na aba Equipe
  const [addEquipeAberto, setAddEquipeAberto] = useState(false);
  const [eqNome, setEqNome] = useState('');
  const [eqEmail, setEqEmail] = useState('');
  const [eqFuncao, setEqFuncao] = useState<PerfilInterno>('tecnico');
  const [eqCargo, setEqCargo] = useState('Metrologista');
  const [salvandoEq, setSalvandoEq] = useState(false);
  const [confirmarRemoverId, setConfirmarRemoverId] = useState('');

  const equipeVisivel = useMemo(() => {
    return usuarios.filter((u) => {
      if (filtroPerfil !== 'todos' && u.perfil_interno !== filtroPerfil) return false;
      return correspondeBusca(busca, u.nome, u.email, u.cargo_profissional, u.perfil_interno);
    });
  }, [busca, filtroPerfil, usuarios]);

  const clientesVisiveis = useMemo(() => {
    return clientes.filter((c) => {
      if (filtroCliente === 'ativas' && c.bloqueada) return false;
      if (filtroCliente === 'bloqueadas' && !c.bloqueada) return false;
      const contatosTxt = c.contatos.map((ct) => `${ct.nome} ${ct.email} ${ct.cargo}`).join(' ');
      return correspondeBusca(busca, c.empresa, c.cnpj, contatosTxt);
    });
  }, [busca, clientes, filtroCliente]);

  return (
    <View>
      {/* KPIs de Administração */}
      <View style={styles.gradeKpis}>
        <TouchableOpacity
          style={[styles.cardKpi, subAba === 'equipe' && { borderColor: CORES.azulPrincipal, borderWidth: 2 }]}
          onPress={() => setSubAba('equipe')}
        >
          <Text style={styles.kpiValor}>{usuarios.length}</Text>
          <Text style={styles.kpiRotulo}>Equipe interna</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.cardKpi, subAba === 'clientes' && { borderColor: CORES.azulPrincipal, borderWidth: 2 }]}
          onPress={() => setSubAba('clientes')}
        >
          <Text style={styles.kpiValor}>{clientes.length}</Text>
          <Text style={styles.kpiRotulo}>Empresas clientes</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cardKpi}
          onPress={() => {
            setSubAba('clientes');
            setFiltroCliente((a) => (a === 'bloqueadas' ? 'todos' : 'bloqueadas'));
          }}
        >
          <Text style={[styles.kpiValor, { color: CORES.vermelho }]}>
            {clientes.filter((c) => c.bloqueada).length}
          </Text>
          <Text style={styles.kpiRotulo}>Bloqueadas</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.cardKpi, subAba === 'convidar' && { borderColor: CORES.azulPrincipal, borderWidth: 2 }]}
          onPress={() => setSubAba('convidar')}
        >
          <Text style={[styles.kpiValor, { color: CORES.azulPrincipal }]}>+</Text>
          <Text style={styles.kpiRotulo}>Convidar usuário</Text>
        </TouchableOpacity>
      </View>

      {/* Busca e Filtros Colapsável */}
      {subAba !== 'convidar' && (
        <View style={estilosComuns.card}>
          <TouchableOpacity style={estilosComuns.linhaEntre} onPress={() => setFiltrosAbertos((a) => !a)}>
            <Text style={estilosComuns.tituloSecao}>
              🔎 Busca e Filtros ({subAba === 'equipe' ? equipeVisivel.length : clientesVisiveis.length})
            </Text>
            <Text style={styles.linkExpandir}>{filtrosAbertos ? '▾ Fechar' : '▸ Abrir'}</Text>
          </TouchableOpacity>
          {filtrosAbertos && (
            <View style={{ marginTop: 8 }}>
              <TextInput
                style={estilosComuns.input}
                value={busca}
                onChangeText={setBusca}
                placeholder="Buscar nome, e-mail, empresa ou CNPJ..."
              />
              {subAba === 'equipe' ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                  {(['todos', 'administrador', 'validador', 'tecnico'] as const).map((p) => (
                    <TouchableOpacity
                      key={p}
                      style={[estilosComuns.chip, filtroPerfil === p && estilosComuns.chipAtivo, { marginRight: 6 }]}
                      onPress={() => setFiltroPerfil(p)}
                    >
                      <Text style={[estilosComuns.chipTexto, filtroPerfil === p && estilosComuns.chipTextoAtivo]}>
                        {p === 'todos' ? 'Todos' : p}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                  {(['todos', 'ativas', 'bloqueadas'] as const).map((f) => (
                    <TouchableOpacity
                      key={f}
                      style={[estilosComuns.chip, filtroCliente === f && estilosComuns.chipAtivo, { marginRight: 6 }]}
                      onPress={() => setFiltroCliente(f)}
                    >
                      <Text style={[estilosComuns.chipTexto, filtroCliente === f && estilosComuns.chipTextoAtivo]}>
                        {f === 'todos' ? 'Todas' : f === 'ativas' ? 'Ativas' : 'Bloqueadas'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          )}
        </View>
      )}

      {/* Sub-aba 1: Equipe Interna */}
      {subAba === 'equipe' && (
        <View>
          <View style={estilosComuns.card}>
            <TouchableOpacity
              style={estilosComuns.linhaEntre}
              onPress={() => setAddEquipeAberto((a) => !a)}
            >
              <Text style={estilosComuns.tituloSecao}>+ Adicionar membro da equipe</Text>
              <Text style={styles.linkExpandir}>{addEquipeAberto ? '▾ Fechar' : '▸ Abrir'}</Text>
            </TouchableOpacity>
            {addEquipeAberto && (
              <View style={{ marginTop: 10 }}>
                <Text style={estilosComuns.rotuloCampo}>Nome completo</Text>
                <TextInput style={estilosComuns.input} value={eqNome} onChangeText={setEqNome} placeholder="Ex.: Ana Souza" />
                <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>E-mail corporativo</Text>
                <TextInput style={estilosComuns.input} value={eqEmail} onChangeText={setEqEmail} autoCapitalize="none" keyboardType="email-address" placeholder="ana@fieg.com.br" />
                <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>Cargo</Text>
                <TextInput style={estilosComuns.input} value={eqCargo} onChangeText={setEqCargo} placeholder="Metrologista" />
                <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>Função no portal</Text>
                <View style={[estilosComuns.linha, { marginTop: 4, flexWrap: 'wrap' }]}>
                  {(['tecnico', 'validador', 'administrador'] as const).map((p) => (
                    <TouchableOpacity
                      key={p}
                      style={[estilosComuns.chip, eqFuncao === p && estilosComuns.chipAtivo, { marginRight: 6 }]}
                      onPress={() => setEqFuncao(p)}
                    >
                      <Text style={[estilosComuns.chipTexto, eqFuncao === p && estilosComuns.chipTextoAtivo]}>{p}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity
                  style={[estilosComuns.botaoPrimario, { marginTop: 10 }, salvandoEq && { opacity: 0.6 }]}
                  disabled={salvandoEq}
                  onPress={async () => {
                    if (!eqNome.trim() || !eqEmail.trim()) return;
                    setSalvandoEq(true);
                    try {
                      const ok = await aoConvidarUsuario({
                        nome: eqNome.trim(),
                        email: eqEmail.trim(),
                        tipo: eqFuncao as unknown as 'equipe',
                        empresa: 'SENAI / ZEISS',
                        cnpj: '',
                        cargo: eqCargo.trim() || 'Metrologista',
                      });
                      if (ok) {
                        setEqNome('');
                        setEqEmail('');
                        setAddEquipeAberto(false);
                      }
                    } finally {
                      setSalvandoEq(false);
                    }
                  }}
                >
                  <Text style={estilosComuns.textoBotaoPrimario}>
                    {salvandoEq ? 'Adicionando...' : 'Adicionar membro'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {equipeVisivel.map((u) => (
          <View key={u.usuario_id} style={estilosComuns.card}>
            <View style={estilosComuns.linhaEntre}>
              <Text style={styles.nomeItem}>{u.nome}</Text>
              <Text style={styles.badgePerfil}>{u.perfil_interno.toUpperCase()}</Text>
            </View>
            {u.email ? <Text style={styles.detalhe}>{u.email}</Text> : null}
            <Text style={styles.detalhe}>
              Em exec.: {u.em_execucao ?? 0} · Concluídos: {u.concluidos ?? 0} · Retrabalhos: {u.retrabalhos ?? 0}
            </Text>
            <Text style={[estilosComuns.rotuloCampo, { marginTop: 8 }]}>Alterar função:</Text>
            <View style={[estilosComuns.linha, { marginTop: 4, flexWrap: 'wrap' }]}>
              {(['tecnico', 'validador', 'administrador'] as const).map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[estilosComuns.chip, u.perfil_interno === p && estilosComuns.chipAtivo, { marginRight: 6 }]}
                  onPress={() => void aoAlterarPerfil(u.usuario_id, p)}
                >
                  <Text style={[estilosComuns.chipTexto, u.perfil_interno === p && estilosComuns.chipTextoAtivo]}>
                    {p}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {aoRemoverMembroEquipe && (
              <View style={{ marginTop: 10 }}>
                {confirmarRemoverId === u.usuario_id ? (
                  <View style={[estilosComuns.linha, { flexWrap: 'wrap' }]}>
                    <TouchableOpacity
                      style={[estilosComuns.botaoPrimario, { backgroundColor: CORES.vermelho }]}
                      onPress={async () => {
                        await aoRemoverMembroEquipe(u.usuario_id);
                        setConfirmarRemoverId('');
                      }}
                    >
                      <Text style={estilosComuns.textoBotaoPrimario}>Confirmar remoção</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={estilosComuns.botaoSecundario}
                      onPress={() => setConfirmarRemoverId('')}
                    >
                      <Text style={estilosComuns.textoBotaoSecundario}>Cancelar</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[estilosComuns.botaoSecundario, { alignSelf: 'flex-start', borderColor: '#FCA5A5' }]}
                    onPress={() => setConfirmarRemoverId(u.usuario_id)}
                  >
                    <Text style={[estilosComuns.textoBotaoSecundario, { color: CORES.vermelho }]}>
                      Remover da equipe
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
          ))}
        </View>
      )}

      {/* Sub-aba 2: Empresas Clientes */}
      {subAba === 'clientes' &&
        clientesVisiveis.map((c) => {
          const bloqueandoEste = bloqueandoId === c.empresa_id;
          const editandoEste = editandoCliente?.empresa_id === c.empresa_id;
          return (
            <View key={c.empresa_id} style={estilosComuns.card}>
              <View style={estilosComuns.linhaEntre}>
                <Text style={[styles.nomeItem, { flex: 1 }]}>{c.empresa}</Text>
                <Text style={[styles.badgePerfil, c.bloqueada && { backgroundColor: '#FEE2E2', color: CORES.vermelho }]}>
                  {c.bloqueada ? 'BLOQUEADA' : 'ATIVA'}
                </Text>
              </View>
              <Text style={styles.detalhe}>
                CNPJ: {c.cnpj || '—'} · Total: {formatarDinheiro(Number(c.valor_total ?? 0))} · Ticket: {formatarDinheiro(Number(c.ticket_medio ?? 0))}
              </Text>
              {c.contatos.map((ct) => (
                <Text key={ct.usuario_id} style={styles.detalhe}>
                  👤 {ct.nome} ({ct.cargo}) · {ct.email}
                </Text>
              ))}
              {c.bloqueada && c.motivo_bloqueio ? (
                <Text style={styles.alertaTexto}>Motivo: {c.motivo_bloqueio}</Text>
              ) : null}

              <View style={[estilosComuns.linha, { marginTop: 8, flexWrap: 'wrap' }]}>
                <TouchableOpacity
                  style={estilosComuns.botaoSecundario}
                  onPress={() => setEditandoCliente(editandoEste ? null : { ...c, contatos: c.contatos.map((x) => ({ ...x })) })}
                >
                  <Text style={estilosComuns.textoBotaoSecundario}>
                    {editandoEste ? 'Fechar edição' : '✏️ Editar cliente'}
                  </Text>
                </TouchableOpacity>
                {c.bloqueada ? (
                  <TouchableOpacity
                    style={estilosComuns.botaoPrimario}
                    onPress={() => void aoAlterarBloqueio(c.empresa_id, false, null)}
                  >
                    <Text style={estilosComuns.textoBotaoPrimario}>Desbloquear</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[estilosComuns.botaoSecundario, { borderColor: CORES.vermelho }]}
                    onPress={() => {
                      setBloqueandoId(bloqueandoEste ? '' : c.empresa_id);
                      setMotivoBloqueio('');
                    }}
                  >
                    <Text style={[estilosComuns.textoBotaoSecundario, { color: CORES.vermelho }]}>
                      Bloquear acesso
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {bloqueandoEste && (
                <View style={{ marginTop: 8 }}>
                  <TextInput
                    style={estilosComuns.input}
                    value={motivoBloqueio}
                    onChangeText={setMotivoBloqueio}
                    placeholder="Motivo do bloqueio (mín. 5 caracteres)..."
                  />
                  <TouchableOpacity
                    style={[estilosComuns.botaoPrimario, { marginTop: 6, backgroundColor: CORES.vermelho }]}
                    onPress={async () => {
                      if (motivoBloqueio.trim().length < 5) return;
                      await aoAlterarBloqueio(c.empresa_id, true, motivoBloqueio.trim());
                      setBloqueandoId('');
                    }}
                  >
                    <Text style={estilosComuns.textoBotaoPrimario}>Confirmar bloqueio</Text>
                  </TouchableOpacity>
                </View>
              )}

              {editandoEste && editandoCliente && (
                <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: CORES.borda }}>
                  <Text style={estilosComuns.rotuloCampo}>Razão Social / Empresa</Text>
                  <TextInput
                    style={estilosComuns.input}
                    value={editandoCliente.empresa}
                    onChangeText={(txt) => setEditandoCliente({ ...editandoCliente, empresa: txt })}
                  />
                  <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>CNPJ</Text>
                  <TextInput
                    style={estilosComuns.input}
                    value={editandoCliente.cnpj ?? ''}
                    onChangeText={(txt) => setEditandoCliente({ ...editandoCliente, cnpj: txt })}
                  />
                  {editandoCliente.contatos.map((ct, idx) => (
                    <View key={ct.usuario_id} style={{ marginTop: 6 }}>
                      <Text style={estilosComuns.rotuloCampo}>Contato {idx + 1} (Nome / E-mail)</Text>
                      <TextInput
                        style={estilosComuns.input}
                        value={ct.nome}
                        onChangeText={(txt) =>
                          setEditandoCliente({
                            ...editandoCliente,
                            contatos: editandoCliente.contatos.map((x, i) => (i === idx ? { ...x, nome: txt } : x)),
                          })
                        }
                      />
                      <TextInput
                        style={[estilosComuns.input, { marginTop: 4 }]}
                        value={ct.email}
                        onChangeText={(txt) =>
                          setEditandoCliente({
                            ...editandoCliente,
                            contatos: editandoCliente.contatos.map((x, i) => (i === idx ? { ...x, email: txt } : x)),
                          })
                        }
                      />
                    </View>
                  ))}
                  <TouchableOpacity
                    style={[estilosComuns.botaoPrimario, { marginTop: 10 }]}
                    onPress={async () => {
                      const ok = await aoAtualizarCliente({
                        empresa_id: editandoCliente.empresa_id,
                        empresa: editandoCliente.empresa,
                        cnpj: editandoCliente.cnpj ?? '',
                        contatos: editandoCliente.contatos,
                      });
                      if (ok) setEditandoCliente(null);
                    }}
                  >
                    <Text style={estilosComuns.textoBotaoPrimario}>Salvar alterações</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}

      {/* Sub-aba 3: Convidar Usuário */}
      {subAba === 'convidar' && (
        <View style={estilosComuns.card}>
          <Text style={estilosComuns.badge}>ADMINISTRADOR</Text>
          <Text style={estilosComuns.tituloSecao}>Convidar novo usuário</Text>
          <View style={[estilosComuns.linha, { marginVertical: 8 }]}>
            {(['cliente', 'equipe'] as const).map((tp) => (
              <TouchableOpacity
                key={tp}
                style={[estilosComuns.chip, convTipo === tp && estilosComuns.chipAtivo, { marginRight: 6 }]}
                onPress={() => setConvTipo(tp)}
              >
                <Text style={[estilosComuns.chipTexto, convTipo === tp && estilosComuns.chipTextoAtivo]}>
                  {tp === 'cliente' ? 'Empresa Cliente' : 'Membro da Equipe'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={estilosComuns.rotuloCampo}>Nome completo</Text>
          <TextInput style={estilosComuns.input} value={convNome} onChangeText={setConvNome} />
          <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>E-mail</Text>
          <TextInput style={estilosComuns.input} value={convEmail} onChangeText={setConvEmail} autoCapitalize="none" />
          <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>Empresa</Text>
          <TextInput style={estilosComuns.input} value={convEmpresa} onChangeText={setConvEmpresa} />
          <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>CNPJ</Text>
          <TextInput style={estilosComuns.input} value={convCnpj} onChangeText={setConvCnpj} />
          <Text style={[estilosComuns.rotuloCampo, { marginTop: 6 }]}>Cargo</Text>
          <TextInput style={estilosComuns.input} value={convCargo} onChangeText={setConvCargo} />
          <TouchableOpacity
            style={[estilosComuns.botaoPrimario, { marginTop: 12 }]}
            disabled={enviandoConvite}
            onPress={async () => {
              setEnviandoConvite(true);
              try {
                const ok = await aoConvidarUsuario({
                  nome: convNome.trim(),
                  email: convEmail.trim().toLowerCase(),
                  tipo: convTipo,
                  empresa: convEmpresa.trim(),
                  cnpj: convCnpj.trim(),
                  cargo: convCargo.trim(),
                });
                if (ok) {
                  setConvNome('');
                  setConvEmail('');
                  setConvEmpresa('');
                  setConvCnpj('');
                }
              } finally {
                setEnviandoConvite(false);
              }
            }}
          >
            <Text style={estilosComuns.textoBotaoPrimario}>
              {enviandoConvite ? 'Enviando convite...' : 'Enviar convite'}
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
  kpiValor: { fontSize: 18, fontWeight: '900', color: CORES.azulEscuro },
  kpiRotulo: { fontSize: 11, fontWeight: '700', color: CORES.textoSecundario, marginTop: 2 },
  linkExpandir: { fontSize: 12, fontWeight: '800', color: CORES.azulPrincipal },
  nomeItem: { fontSize: 14, fontWeight: '800', color: CORES.azulEscuro },
  badgePerfil: {
    fontSize: 10,
    fontWeight: '800',
    color: CORES.azulPrincipal,
    backgroundColor: CORES.fundoClaro,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  detalhe: { fontSize: 12, color: CORES.textoSecundario, marginTop: 3 },
  alertaTexto: { fontSize: 12, color: CORES.vermelho, fontWeight: '700', marginTop: 4 },
});
