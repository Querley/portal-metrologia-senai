import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CORES } from '../../theme';

/**
 * Barra de progresso tátil (0% a 100%) clicável e arrastável em toda a área.
 * Atualiza visualmente durante o arraste e salva no Supabase ao soltar.
 */
export function SliderProgressoEtapa({
  valor,
  bloqueado = false,
  aoConfirmar,
}: {
  valor: number;
  bloqueado?: boolean;
  aoConfirmar: (novoPercentual: number) => void;
}) {
  const [valorLocal, setValorLocal] = useState(valor);
  const valorLocalRef = useRef(valor);
  const arrastandoRef = useRef(false);
  const larguraTrilhoRef = useRef(260);
  const trilhoXRef = useRef(0);
  const trilhoNativoRef = useRef<View | null>(null);
  const divTrilhoRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!arrastandoRef.current) {
      setValorLocal(valor);
      valorLocalRef.current = valor;
    }
  }, [valor]);

  function atualizarLocal(novo: number) {
    const limitado = Math.max(0, Math.min(100, Math.round(novo)));
    setValorLocal(limitado);
    valorLocalRef.current = limitado;
  }

  function atualizarPorPageX(pageX: number) {
    const largura = larguraTrilhoRef.current;
    if (largura <= 0) return;
    const pct = ((pageX - trilhoXRef.current) / largura) * 100;
    atualizarLocal(pct);
  }

  function medirTrilhoNativo(aposMedir?: () => void) {
    trilhoNativoRef.current?.measureInWindow((x, _y, width) => {
      if (width > 0) {
        trilhoXRef.current = x;
        larguraTrilhoRef.current = width;
      }
      aposMedir?.();
    });
  }

  function calcularPctPorClientX(clientX: number): number {
    const rect = divTrilhoRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return valorLocalRef.current;
    return ((clientX - rect.left) / rect.width) * 100;
  }

  const corPreenchimento =
    valorLocal === 100 ? '#059669' : valorLocal > 0 ? CORES.azulPrincipal : '#94A3B8';

  if (typeof document !== 'undefined') {
    return (
      <View style={[styles.linha, bloqueado && { opacity: 0.45 }]}>
        <div
          ref={divTrilhoRef}
          role="slider"
          aria-label="Progresso da etapa"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={valorLocal}
          aria-disabled={bloqueado}
          tabIndex={bloqueado ? -1 : 0}
          onPointerDown={(e) => {
            if (bloqueado) return;
            arrastandoRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            atualizarLocal(calcularPctPorClientX(e.clientX));
          }}
          onPointerMove={(e) => {
            if (bloqueado || !arrastandoRef.current) return;
            atualizarLocal(calcularPctPorClientX(e.clientX));
          }}
          onPointerUp={() => {
            if (bloqueado || !arrastandoRef.current) return;
            arrastandoRef.current = false;
            aoConfirmar(valorLocalRef.current);
          }}
          onPointerCancel={() => {
            arrastandoRef.current = false;
          }}
          style={{
            flex: 1,
            height: 22,
            borderRadius: 999,
            backgroundColor: '#E2E8F0',
            position: 'relative',
            cursor: bloqueado ? 'not-allowed' : 'pointer',
            userSelect: 'none',
            touchAction: 'none',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              width: `${valorLocal}%`,
              height: '100%',
              borderRadius: 999,
              backgroundColor: corPreenchimento,
              pointerEvents: 'none',
              transition: arrastandoRef.current ? 'none' : 'width 120ms ease',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: `calc(${valorLocal}% - 9px)`,
              width: 18,
              height: 18,
              borderRadius: '50%',
              backgroundColor: '#FFFFFF',
              border: `2.5px solid ${corPreenchimento}`,
              boxShadow: '0 1px 4px rgba(0,0,0,0.22)',
              pointerEvents: 'none',
            }}
          />
        </div>
        <Text style={styles.textoPct}>{valorLocal}%</Text>
      </View>
    );
  }

  return (
    <View style={[styles.linha, bloqueado && { opacity: 0.45 }]}>
      <View
        ref={trilhoNativoRef}
        style={styles.areaToqueNativa}
        onLayout={() => {
          medirTrilhoNativo();
        }}
        onStartShouldSetResponder={() => !bloqueado}
        onMoveShouldSetResponder={() => !bloqueado}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e: { nativeEvent: { pageX: number } }) => {
          arrastandoRef.current = true;
          const { pageX } = e.nativeEvent;
          medirTrilhoNativo(() => atualizarPorPageX(pageX));
        }}
        onResponderMove={(e: { nativeEvent: { pageX: number } }) => {
          atualizarPorPageX(e.nativeEvent.pageX);
        }}
        onResponderRelease={() => {
          arrastandoRef.current = false;
          aoConfirmar(valorLocalRef.current);
        }}
        onResponderTerminate={() => {
          if (!arrastandoRef.current) return;
          arrastandoRef.current = false;
          aoConfirmar(valorLocalRef.current);
        }}
      >
        <View style={styles.trilhoNativo} pointerEvents="none">
          <View
            style={[
              styles.preenchimentoNativo,
              { width: `${valorLocal}%`, backgroundColor: corPreenchimento },
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.bolinhaNativa,
            {
              left: `${valorLocal}%`,
              borderColor: corPreenchimento,
            },
          ]}
        />
      </View>
      <Text style={styles.textoPct}>{valorLocal}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  areaToqueNativa: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
    position: 'relative',
  },
  trilhoNativo: {
    width: '100%',
    height: 16,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  preenchimentoNativo: {
    height: '100%',
    borderRadius: 999,
  },
  bolinhaNativa: {
    position: 'absolute',
    width: 22,
    height: 22,
    marginLeft: -11,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 2.5,
    elevation: 3,
  },
  textoPct: {
    width: 42,
    textAlign: 'right',
    fontSize: 12.5,
    fontWeight: '900',
    color: CORES.azulEscuro,
  },
});
