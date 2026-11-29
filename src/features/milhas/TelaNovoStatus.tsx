/**
 * 05c · Pouso · Novo status de viajante (Figma 945:6081 · Clean · Emil Design Eng).
 *
 * Tela cheia cerimonial exibida apenas nos 6 marcos raros de subida de nível (camada Rare / delight):
 * palco de joalheria com luz radial da cor do material, anéis orbitais hairline, insígnia 3D real,
 * card tonal sem borda com confirmação do desbloqueio + progresso para o próximo nível e ações limpas.
 */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeIn, FadeInDown, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { NIVEIS, nivelPorId, statusDeViajante } from '@/domain/status/niveis';
import { Button, color, haptic, Icon, IconButton, radius, screenGutter, space, Text } from '@/ds';
import { motion } from '@/ds/motion';
import { INSIGNIAS } from '@/features/mala/insignias';
import { t } from '@/i18n';

import { EmblemaDeNivel } from './EmblemaDeNivel';

const PALCO_W = 260;
const PALCO_H = 232;

const TEXTO_ENTER = FadeInDown.delay(70).duration(280).easing(motion.easing.easeOut).reduceMotion(ReduceMotion.System);
const CARD_ENTER = FadeInDown.delay(140).duration(300).easing(motion.easing.easeOut).reduceMotion(ReduceMotion.System);
const LUZ_ENTER = FadeIn.duration(400).easing(motion.easing.easeOut).reduceMotion(ReduceMotion.System);

export function TelaNovoStatus({ nivelId, milhasParam }: { nivelId?: string; milhasParam?: number }) {
  const insets = useSafeAreaInsets();
  const reduzir = useReducedMotion();
  const nivel = nivelPorId(nivelId) ?? NIVEIS[3];
  const meta = INSIGNIAS[nivel.id];
  const milhasTotais = Math.max(nivel.milhas, Number.isFinite(milhasParam) ? (milhasParam as number) : nivel.milhas);
  const status = statusDeViajante(milhasTotais);

  const escala = useSharedValue(reduzir ? 1 : 0.9);
  const opacidade = useSharedValue(reduzir ? 1 : 0);

  useEffect(() => {
    haptic.sucesso();
    if (!reduzir) {
      escala.set(withTiming(1, { duration: 420, easing: motion.easing.emphasizedDecelerate, reduceMotion: ReduceMotion.System }));
      opacidade.set(withTiming(1, { duration: 360, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
    }
  }, [escala, opacidade, reduzir]);

  const estiloEmblema = useAnimatedStyle(() => ({
    opacity: opacidade.value,
    transform: [{ scale: escala.value }],
  }));

  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const verNaMala = () => router.replace({ pathname: '/mala', params: { aba: 'insignias' } });

  const progressoPct = Math.max(status.proximo ? 4 : 100, Math.round(status.progresso * 100));

  return (
    <View
      style={[
        styles.tela,
        {
          paddingTop: insets.top + space[16],
          paddingBottom: Math.max(insets.bottom, space[16]) + space[4],
        },
      ]}
    >
      {/* Topo balanceado: spacer | tag NOVO STATUS | botão fechar */}
      <View style={styles.topo}>
        <View style={styles.spacerTopo} />
        <View style={styles.tagEyebrow}>
          <Text variant="Caption/Strong 12" style={styles.textoEyebrow}>
            {t('novoStatus.tag')}
          </Text>
        </View>
        <IconButton icon="fechar" accessibilityLabel={t('novoStatus.fechar')} onPress={fechar} />
      </View>

      {/* Cerimônia central */}
      <View style={styles.centro}>
        <View style={styles.palco} accessible accessibilityRole="image" accessibilityLabel={`${nivel.nome} — ${meta.materialDetalhe}`}>
          <Animated.View entering={LUZ_ENTER} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width={PALCO_W} height={PALCO_H} style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id="luzStatus" cx="50%" cy="48%" rx="50%" ry="50%">
                  <Stop offset="0" stopColor={meta.luz} stopOpacity={0.26} />
                  <Stop offset="0.5" stopColor={meta.luz} stopOpacity={0.08} />
                  <Stop offset="1" stopColor={meta.luz} stopOpacity={0} />
                </RadialGradient>
                <RadialGradient id="sombraStatus" cx="50%" cy="50%" rx="50%" ry="50%">
                  <Stop offset="0" stopColor="#000000" stopOpacity={0.65} />
                  <Stop offset="1" stopColor="#000000" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Ellipse cx={PALCO_W / 2} cy={112} rx={128} ry={128} fill="url(#luzStatus)" />
              <Ellipse cx={PALCO_W / 2} cy={210} rx={58} ry={8} fill="url(#sombraStatus)" />
            </Svg>
            <View style={[styles.anelExterno, { borderColor: `${meta.luz}29` }]} />
            <View style={styles.anelInterno} />
          </Animated.View>

          <Animated.View style={[styles.emblemaWrap, estiloEmblema]}>
            <EmblemaDeNivel nivel={nivel.id} tamanho={168} />
          </Animated.View>
        </View>

        <Animated.View entering={TEXTO_ENTER} style={styles.textos}>
          <Text variant="Heading/Screen 32" style={styles.titulo} accessibilityRole="header">
            {nivel.nome}
          </Text>
          <Text variant="Body/Medium 14" tone="secondary" style={styles.subtitulo}>
            {t('novoStatus.subtitulo', { milhas: nivel.milhas.toLocaleString('pt-BR'), material: meta.material })}
          </Text>
        </Animated.View>

        <Animated.View entering={CARD_ENTER} style={styles.card}>
          <View style={styles.desbloqueioLinha}>
            <View style={styles.circuloCheck}>
              <Icon name="confirmacao" size={16} color={color.accent.default} />
            </View>
            <View style={styles.desbloqueioTextos}>
              <Text variant="Label/Medium 14">{t('novoStatus.desbloqueada', { material: meta.material })}</Text>
              <Text variant="Caption/Regular 12" tone="tertiary">
                {t('novoStatus.guardadaNaMala')}
              </Text>
            </View>
          </View>

          <View style={styles.divisor} />

          <View style={styles.proximoBloco}>
            <View style={styles.proximoLinha}>
              <Text variant="Caption/Medium 12" tone="secondary">
                {status.proximo ? t('novoStatus.proximoNivel', { nome: status.proximo.nome }) : t('novoStatus.nivelMaximo')}
              </Text>
              <Text variant="Caption/Medium 12" tone="accent">
                {status.proximo
                  ? `${milhasTotais.toLocaleString('pt-BR')} / ${status.proximo.milhas.toLocaleString('pt-BR')} mi`
                  : `${milhasTotais.toLocaleString('pt-BR')} mi`}
              </Text>
            </View>
            <View style={styles.trilho}>
              <View style={[styles.barra, { width: `${progressoPct}%` }]} />
            </View>
          </View>
        </Animated.View>
      </View>

      {/* Ações inferiores */}
      <View style={styles.acoes}>
        <Button label={t('novoStatus.verNaMala')} icon={null} onPress={verNaMala} />
        <Button variant="link" size="medium" label={t('novoStatus.continuar')} onPress={fechar} style={{ alignSelf: 'center' }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: color.bg.app,
    paddingHorizontal: screenGutter,
    justifyContent: 'space-between',
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spacerTopo: {
    width: 36,
    height: 36,
  },
  tagEyebrow: {
    paddingVertical: 6,
    paddingHorizontal: space[12],
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 198, 41, 0.09)',
  },
  textoEyebrow: {
    color: color.accent.default,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
  },
  centro: {
    alignItems: 'center',
    gap: space[24],
  },
  palco: {
    width: PALCO_W,
    height: PALCO_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anelExterno: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    borderWidth: 1,
    left: (PALCO_W - 210) / 2,
    top: 8,
  },
  anelInterno: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    left: (PALCO_W - 176) / 2,
    top: 25,
  },
  emblemaWrap: {
    marginTop: -space[8],
  },
  textos: {
    alignItems: 'center',
    gap: space[8],
    paddingHorizontal: space[16],
  },
  titulo: {
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1,
    fontWeight: '600',
    textAlign: 'center',
  },
  subtitulo: {
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 300,
  },
  card: {
    width: '100%',
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    padding: space[16],
    gap: space[14],
  },
  desbloqueioLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
  },
  circuloCheck: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 198, 41, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  desbloqueioTextos: {
    flex: 1,
    gap: 2,
  },
  divisor: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.border.subtle,
  },
  proximoBloco: {
    gap: space[8],
  },
  proximoLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[8],
  },
  trilho: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: color.surface.track,
    overflow: 'hidden',
  },
  barra: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: color.accent.default,
  },
  acoes: {
    gap: space[4],
  },
});
