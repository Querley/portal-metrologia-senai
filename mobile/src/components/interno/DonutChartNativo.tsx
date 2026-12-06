import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CORES } from '../../theme';

export type FatiaDonutNativo = {
  rotulo: string;
  valor: number;
  cor: string;
};

const SEGMENTOS = 72;
const TAMANHO = 104;
const RAIO = TAMANHO / 2;
const MIOLO = 68;

export function DonutChartNativo({
  fatias,
  centroValor,
  centroRotulo,
}: {
  fatias: FatiaDonutNativo[];
  centroValor: string;
  centroRotulo: string;
}) {
  const total = fatias.reduce((acc, f) => acc + Math.max(0, f.valor), 0);

  const coresPorSegmento: string[] = [];
  if (total <= 0) {
    for (let i = 0; i < SEGMENTOS; i++) coresPorSegmento.push('#E2E8F0');
  } else {
    const validas = fatias.filter((f) => f.valor > 0);
    let acumulado = 0;
    const limites = validas.map((f) => {
      const inicio = acumulado;
      acumulado += f.valor / total;
      return { inicio, fim: acumulado, cor: f.cor };
    });
    for (let i = 0; i < SEGMENTOS; i++) {
      const frac = (i + 0.5) / SEGMENTOS;
      const achada = limites.find((l) => frac >= l.inicio && frac <= l.fim) ?? limites[limites.length - 1];
      coresPorSegmento.push(achada?.cor ?? '#E2E8F0');
    }
  }

  return (
    <View style={styles.externo}>
      {coresPorSegmento.map((cor, i) => (
        <View
          key={i}
          style={[
            styles.fatiaWrap,
            { transform: [{ rotate: `${i * (360 / SEGMENTOS)}deg` }] },
          ]}
        >
          <View style={[styles.fatiaTopo, { backgroundColor: cor }]} />
        </View>
      ))}
      <View style={styles.miolo}>
        <Text style={styles.centroValor} numberOfLines={1}>
          {centroValor}
        </Text>
        <Text style={styles.centroRotulo} numberOfLines={1}>
          {centroRotulo}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  externo: {
    width: TAMANHO,
    height: TAMANHO,
    borderRadius: RAIO,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fatiaWrap: {
    position: 'absolute',
    left: RAIO - 3.5,
    top: 0,
    width: 7,
    height: TAMANHO,
  },
  fatiaTopo: {
    width: 7,
    height: RAIO,
  },
  miolo: {
    width: MIOLO,
    height: MIOLO,
    borderRadius: MIOLO / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    zIndex: 2,
  },
  centroValor: {
    fontSize: 16,
    fontWeight: '900',
    color: CORES.azulEscuro,
  },
  centroRotulo: {
    fontSize: 9.5,
    fontWeight: '700',
    color: CORES.textoSecundario,
  },
});
