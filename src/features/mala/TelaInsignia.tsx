/**
 * M1d · Insígnia em destaque (Figma 918:6041). Espelha M1b · Souvenir em destaque:
 * exibe o emblema 3D do nível sobre palco com luz ambiente do material e linhas hairline de detalhe.
 */
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useContagens, useVoosEncerrados } from '@/data/historico/useHistorico';
import { resumoDoDiario } from '@/domain/historico/historico';
import { NIVEIS, type NivelId } from '@/domain/status/niveis';
import { color, InfoBanner, screenGutter, space, Text, TopBar } from '@/ds';
import { motion } from '@/ds/motion';
import { EmblemaDeNivel } from '@/features/milhas/EmblemaDeNivel';
import { locale, t } from '@/i18n';

import { insigniaDoNivel, nomeDoNivel } from './insignias';

const TAMANHO_GEMA = 184;

export function TelaInsignia({ nivelId }: { nivelId: string }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const voos = useVoosEncerrados();
  const contagens = useContagens();
  const milhas = resumoDoDiario(voos.data ?? []).milhas + (contagens.data?.milhasBonus ?? 0);
  const nivel = NIVEIS.find((n) => n.id === nivelId);

  const entrada = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      entrada.set(1);
      return;
    }
    entrada.set(withTiming(1, { duration: 240, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
  }, [reduced, entrada]);

  const estiloGema = useAnimatedStyle(() => ({
    opacity: entrada.get(),
    transform: [{ scale: 0.94 + entrada.get() * 0.06 }],
  }));

  const topo = <TopBar title={t('mala.abaInsignias')} onBack={() => router.back()} />;

  if (!nivel) {
    return (
      <View style={[styles.tela, { paddingTop: insets.top + space[6], paddingHorizontal: screenGutter, gap: space[24] }]}>
        {topo}
        <InfoBanner message={t('mala.insigniaNaoEncontrada')} />
      </View>
    );
  }

  const meta = insigniaDoNivel(nivel.id as NivelId);
  const nome = nomeDoNivel(nivel.id as NivelId);
  const conquistada = milhas >= nivel.milhas;
  const faltam = Math.max(0, nivel.milhas - milhas);
  const inicial = nivel.milhas === 0;

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={[
        styles.conteudo,
        { paddingTop: insets.top + space[6], paddingBottom: insets.bottom + space[24], paddingHorizontal: screenGutter },
      ]}
    >
      {topo}

      <View style={styles.centro}>
        <Palco luz={meta.luz} apagado={!conquistada}>
          <Animated.View style={estiloGema}>
            <EmblemaDeNivel nivel={nivel.id} tamanho={TAMANHO_GEMA} apagado={!conquistada} />
          </Animated.View>
        </Palco>

        <View style={{ alignItems: 'center', gap: space[4] }}>
          <Text variant="Heading/Screen 32" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {nome}
          </Text>
          <Text variant="Body/Medium 14" tone="tertiary" style={{ textAlign: 'center' }}>
            {inicial
              ? t('mala.insigniaSubtituloInicial', { material: meta.material.toLowerCase() })
              : t('mala.insigniaSubtitulo', { material: meta.material.toLowerCase() })}
          </Text>
        </View>
      </View>

      <View style={{ paddingVertical: space[4] }}>
        <Linha rotulo={t('mala.material')} valor={meta.materialDetalhe} />
        <Linha
          rotulo={t('mala.desbloqueio')}
          valor={inicial ? t('mala.desbloqueioInicial') : t('mala.desbloqueioMilhas', { milhas: nivel.milhas.toLocaleString(locale()) })}
        />
        <Linha
          rotulo={t('mala.situacao')}
          valor={conquistada ? t('mala.conquistada') : t('mala.faltamMilhas', { milhas: faltam.toLocaleString(locale()) })}
          ultima
        />
      </View>
    </ScrollView>
  );
}

function Palco({ luz, apagado, children }: { luz: string; apagado?: boolean; children: React.ReactNode }) {
  const [largura, setLargura] = useState(0);
  const altura = TAMANHO_GEMA + 64;
  return (
    <View style={{ width: '100%', height: altura, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setLargura(e.nativeEvent.layout.width)}>
      {largura > 0 && !apagado ? (
        <Svg width={largura} height={altura} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="luzInsignia" cx="50%" cy="50%" rx="42%" ry="48%">
              <Stop offset="0" stopColor={luz} stopOpacity={0.26} />
              <Stop offset="0.65" stopColor={luz} stopOpacity={0.05} />
              <Stop offset="1" stopColor={luz} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={largura / 2} cy={altura / 2} rx={largura * 0.42} ry={altura * 0.48} fill="url(#luzInsignia)" />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

function Linha({ rotulo, valor, ultima }: { rotulo: string; valor: string; ultima?: boolean }) {
  return (
    <View style={[styles.linha, !ultima && styles.divisor]} accessible accessibilityLabel={`${rotulo}: ${valor}`}>
      <Text variant="Body/Medium 14" tone="tertiary">
        {rotulo}
      </Text>
      <Text variant="Label/Medium 14" style={{ flexShrink: 1, textAlign: 'right' }} numberOfLines={1}>
        {valor}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: color.bg.app },
  conteudo: { flexGrow: 1, justifyContent: 'space-between', gap: space[24] },
  centro: { alignItems: 'center', gap: space[12] },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[12], paddingVertical: space[14] },
  divisor: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.subtle },
});

