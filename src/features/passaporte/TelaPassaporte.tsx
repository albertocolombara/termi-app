/**
 * M2 · Passaporte (Figma v3). PRD: RF-32; UC-10.
 * Resumo (carimbos, países, milhas) e as páginas do passaporte com 9 carimbos cada, em ordem de pouso.
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { EstadoDaLeitura } from '@/features/historico/EstadoDaLeitura';
import { router } from 'expo-router';
import Animated, { cubicBezier } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCarimbos, useVoosEncerrados } from '@/data/historico/useHistorico';
import { resumoDoDiario } from '@/domain/historico/historico';
import { color, radius, screenGutter, space, Text, TopBar } from '@/ds';
import { t } from '@/i18n';

import { CarimboDoPassaporte, dataDoCarimbo } from './CarimboDoPassaporte';

const POR_PAGINA = 9;
const DOT_TRANSITION = {
  transitionProperty: 'all',
  transitionDuration: 200,
  transitionTimingFunction: cubicBezier(0.77, 0, 0.175, 1),
} as const;
/** Giro de cada posição da página (Figma M2), para os carimbos parecerem batidos à mão. */
const GIROS = [-8, 6, -4, -10, 7, -6, 4, 9, -3];

export function TelaPassaporte() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const selos = useCarimbos();
  const q = useVoosEncerrados();
  const carimbos = selos.data ?? [];
  // O passaporte é registro: mostra a distância real voada, sem o 2× do Plus nem o bônus da meta.
  const milhas = resumoDoDiario(q.data ?? []).milhasVoadas;
  const paises = new Set(carimbos.map((c) => c.pais).filter(Boolean)).size;
  const [pagina, setPagina] = useState(0);

  if (q.data === undefined || selos.data === undefined) {
    return <EstadoDaLeitura titulo={t('passaporte.titulo')} consultas={[q, selos]} />;
  }

  const largura = width - screenGutter * 2;
  const paginas: (typeof carimbos)[] = [];
  for (let i = 0; i < Math.max(1, carimbos.length); i += POR_PAGINA) paginas.push(carimbos.slice(i, i + POR_PAGINA));

  const aoRolar = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPagina(Math.round(e.nativeEvent.contentOffset.x / largura));

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={{ paddingTop: insets.top + space[6], paddingBottom: insets.bottom + space[24], gap: space[24] }}
    >
      <View style={{ paddingHorizontal: screenGutter }}>
        <TopBar title={t('passaporte.titulo')} onBack={() => router.back()} />
      </View>

      <View style={{ gap: space[20] }}>
        <View style={{ paddingHorizontal: screenGutter }}>
          <View style={styles.resumo}>
            <Bloco valor={String(carimbos.length)} rotulo={t('passaporte.carimbos')} />
            <View style={styles.divisor} />
            <Bloco valor={String(paises)} rotulo={t('passaporte.paises')} />
            <View style={styles.divisor} />
            <Bloco valor={milhas.toLocaleString('pt-BR')} rotulo={t('passaporte.milhas')} />
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={aoRolar}
          snapToInterval={largura}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          contentContainerStyle={{ paddingHorizontal: screenGutter }}
        >
          {paginas.map((lista, n) => (
            <View key={n} style={[styles.pagina, n > 0 && styles.paginaSeguinte, { width: largura }]}>
              <View style={styles.cabecalhoDaPagina}>
                <Text variant="Caption/Strong 12" tone="onPaper">
                  {t('passaporte.cabecalho')}
                </Text>
                <Text variant="Caption/Regular 12" tone="onPaper" style={{ opacity: 0.55 }}>
                  {t('passaporte.pagina', { n: n + 1 })}
                </Text>
              </View>
              {lista.length === 0 ? (
                <Text variant="Body/Medium 14" tone="onPaper" style={{ textAlign: 'center', paddingVertical: space[40], opacity: 0.55 }}>
                  {t('passaporte.vazio')}
                </Text>
              ) : (
                <View style={styles.grade}>
                  {lista.map((c, i) => {
                    const codigo = c.aeroporto ?? '—';
                    const cidade = c.cidade ?? codigo;
                    return (
                      <View
                        key={c.id}
                        style={styles.casa}
                        accessible
                        accessibilityLabel={t('passaporte.carimboAcessivel', { cidade, codigo, data: dataDoCarimbo(c.data) })}
                      >
                        <CarimboDoPassaporte cidade={cidade} codigo={codigo} data={c.data} tamanho={Math.min(104, (largura - 32) / 3 - 4)} giro={GIROS[i % GIROS.length]} />
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          ))}
        </ScrollView>

        {paginas.length > 1 ? (
          <View style={styles.paginas}>
            {paginas.map((_, i) => (
              <Animated.View key={i} style={[styles.indicador, DOT_TRANSITION, i === pagina && styles.indicadorAtivo]} />
            ))}
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Bloco({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <View style={styles.bloco} accessible accessibilityLabel={`${valor} ${rotulo}`}>
      <Text variant="Heading/Data 24">{valor}</Text>
      <Text variant="Caption/Regular 12" tone="tertiary">
        {rotulo}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: color.bg.app },
  resumo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space[6],
  },
  divisor: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: color.border.subtle,
  },
  bloco: { flex: 1, alignItems: 'center', gap: space[2], paddingHorizontal: space[8] },
  pagina: {
    gap: space[14],
    paddingTop: space[16],
    paddingHorizontal: space[16],
    paddingBottom: space[20],
    minHeight: 455,
    backgroundColor: color.surface.paper,
    borderTopLeftRadius: radius.xs,
    borderBottomLeftRadius: radius.xs,
    borderTopRightRadius: radius.card,
    borderBottomRightRadius: radius.card,
    borderLeftWidth: 3,
    borderLeftColor: color.carimbo.bordaDoPapel,
  },
  paginaSeguinte: {
    borderTopLeftRadius: radius.card,
    borderBottomLeftRadius: radius.card,
  },
  cabecalhoDaPagina: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: space[10],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.carimbo.bordaDoPapel,
  },
  grade: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space[14] },
  casa: { width: '33.333%', alignItems: 'center', justifyContent: 'center', minHeight: 110 },
  paginas: { flexDirection: 'row', justifyContent: 'center', gap: space[6] },
  indicador: { width: 8, height: 4, borderRadius: 2, backgroundColor: color.surface.strong },
  indicadorAtivo: { width: 20, backgroundColor: color.accent.default },
});
