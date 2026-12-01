/**
 * 05c · Pouso · Novo status de viajante (Figma 945:6081 · Clean · Emil Design Eng).
 *
 * Tela cheia cerimonial exibida apenas nos 6 marcos raros de subida de nível (camada Rare / delight):
 * 1. Aterrissagem física do cristal 3D + sombra sincronizada + varredura única de brilho especular.
 * 2. Expansão concêntrica dos anéis orbitais + pulso único da luz radial da cor do material.
 * 3. Pulso do selo de check + preenchimento animado da barra rumo ao próximo nível.
 * 4. Toque interativo no cristal repete o brilho especular com feedback tátil (sem loop infinito).
 */
import { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  FadeInDown,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { NIVEIS, nivelPorId, statusDeViajante } from '@/domain/status/niveis';
import { Button, color, haptic, Icon, IconButton, radius, screenGutter, space, Text } from '@/ds';
import { motion } from '@/ds/motion';
import { insigniaDoNivel, nomeDoNivel } from '@/features/mala/insignias';
import { locale, t } from '@/i18n';

import { EmblemaDeNivel } from './EmblemaDeNivel';

const PALCO_W = 260;
const PALCO_H = 232;
const EMBLEMA_TAM = 168;

const TEXTO_ENTER = FadeInDown.delay(90).duration(280).easing(motion.easing.easeOut).reduceMotion(ReduceMotion.System);
const CARD_ENTER = FadeInDown.delay(160).duration(300).easing(motion.easing.easeOut).reduceMotion(ReduceMotion.System);

export function TelaNovoStatus({ nivelId, milhasParam }: { nivelId?: string; milhasParam?: number }) {
  const insets = useSafeAreaInsets();
  const reduzir = useReducedMotion();
  const nivel = nivelPorId(nivelId) ?? NIVEIS[3];
  const meta = insigniaDoNivel(nivel.id);
  const nome = nomeDoNivel(nivel.id);
  const milhasTotais = Math.max(nivel.milhas, Number.isFinite(milhasParam) ? (milhasParam as number) : nivel.milhas);
  const status = statusDeViajante(milhasTotais);
  const progressoAlvo = status.proximo ? Math.max(0.04, Math.min(1, status.progresso)) : 1;

  // #1 — Cristal 3D + sombra + varredura especular única
  const escala = useSharedValue(reduzir ? 1 : 0.84);
  const deslocY = useSharedValue(reduzir ? 0 : 18);
  const rotacao = useSharedValue(reduzir ? 0 : -6);
  const opacidade = useSharedValue(reduzir ? 1 : 0);
  const sombra = useSharedValue(reduzir ? 1 : 0);
  const brilhoX = useSharedValue(-190);
  const brilhoOp = useSharedValue(0);

  // #2 — Anéis orbitais concêntricos + pulso único da luz radial
  const anelInt = useSharedValue(reduzir ? 1 : 0);
  const anelExt = useSharedValue(reduzir ? 1 : 0);
  const luzEscala = useSharedValue(reduzir ? 1 : 0.75);
  const luzOp = useSharedValue(reduzir ? 1 : 0);

  // #3 — Check dourado + barra do próximo nível
  const checkEscala = useSharedValue(reduzir ? 1 : 0.7);
  const barraEscala = useSharedValue(reduzir ? progressoAlvo : 0);

  const dispararBrilho = useCallback(
    (atrasoMs: number, duracaoMs: number) => {
      if (reduzir) return;
      brilhoX.set(-190);
      brilhoOp.set(0);
      brilhoX.set(
        withDelay(atrasoMs, withTiming(190, { duration: duracaoMs, easing: motion.easing.easeInOut, reduceMotion: ReduceMotion.System })),
      );
      brilhoOp.set(
        withDelay(
          atrasoMs,
          withSequence(
            withTiming(1, { duration: Math.round(duracaoMs * 0.25), easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }),
            withTiming(1, { duration: Math.round(duracaoMs * 0.45), reduceMotion: ReduceMotion.System }),
            withTiming(0, { duration: Math.round(duracaoMs * 0.3), easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }),
          ),
        ),
      );
    },
    [brilhoOp, brilhoX, reduzir],
  );

  useEffect(() => {
    haptic.sucesso();
    if (reduzir) {
      opacidade.set(withTiming(1, { duration: 200 }));
      luzOp.set(withTiming(1, { duration: 200 }));
      return;
    }

    // #1 Aterrissagem com peso físico
    escala.set(withSpring(1, { duration: 520, dampingRatio: 0.78, reduceMotion: ReduceMotion.System }));
    deslocY.set(withSpring(0, { duration: 520, dampingRatio: 0.82, reduceMotion: ReduceMotion.System }));
    rotacao.set(withSpring(0, { duration: 520, dampingRatio: 0.82, reduceMotion: ReduceMotion.System }));
    opacidade.set(withTiming(1, { duration: 280, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
    sombra.set(withTiming(1, { duration: 480, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
    dispararBrilho(300, 540);

    // #2 Onda concêntrica dos anéis + pulso único da luz
    anelInt.set(withDelay(80, withTiming(1, { duration: 460, easing: motion.easing.emphasizedDecelerate, reduceMotion: ReduceMotion.System })));
    anelExt.set(withDelay(150, withTiming(1, { duration: 520, easing: motion.easing.emphasizedDecelerate, reduceMotion: ReduceMotion.System })));
    luzOp.set(withTiming(1, { duration: 360, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
    luzEscala.set(
      withSequence(
        withTiming(1.06, { duration: 340, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }),
        withTiming(1, { duration: 260, easing: motion.easing.standard, reduceMotion: ReduceMotion.System }),
      ),
    );

    // #3 Check + preenchimento da barra do próximo nível
    checkEscala.set(withDelay(260, withSpring(1, motion.spring.settle)));
    barraEscala.set(withDelay(320, withTiming(progressoAlvo, { duration: 420, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System })));
  }, [anelExt, anelInt, barraEscala, checkEscala, deslocY, dispararBrilho, escala, luzEscala, luzOp, opacidade, progressoAlvo, reduzir, rotacao, sombra]);

  // #4 Toque interativo no cristal: micro-pulso tátil + repete o brilho especular
  const tocarCristal = () => {
    haptic.selecao();
    if (reduzir) return;
    escala.set(
      withSequence(
        withTiming(0.95, { duration: 110, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }),
        withSpring(1, { duration: 360, dampingRatio: 0.75, reduceMotion: ReduceMotion.System }),
      ),
    );
    dispararBrilho(40, 500);
  };

  const estiloEmblema = useAnimatedStyle(() => ({
    opacity: opacidade.value,
    transform: [{ translateY: deslocY.value }, { scale: escala.value }, { rotateZ: `${rotacao.value}deg` }],
  }));

  const estiloSombra = useAnimatedStyle(() => ({
    opacity: sombra.value,
    transform: [{ scaleX: interpolate(sombra.value, [0, 1], [0.65, 1]) }],
  }));

  const estiloBrilho = useAnimatedStyle(() => ({
    opacity: brilhoOp.value,
    transform: [{ translateX: brilhoX.value }, { rotateZ: '-28deg' }],
  }));

  const estiloLuz = useAnimatedStyle(() => ({
    opacity: luzOp.value,
    transform: [{ scale: luzEscala.value }],
  }));

  const estiloAnelInt = useAnimatedStyle(() => ({
    opacity: anelInt.value,
    transform: [{ scale: interpolate(anelInt.value, [0, 1], [0.82, 1]) }],
  }));

  const estiloAnelExt = useAnimatedStyle(() => ({
    opacity: anelExt.value,
    transform: [{ scale: interpolate(anelExt.value, [0, 1], [0.86, 1]) }],
  }));

  const estiloCheck = useAnimatedStyle(() => ({
    transform: [{ scale: checkEscala.value }],
  }));

  const estiloBarra = useAnimatedStyle(() => ({
    transform: [{ scaleX: barraEscala.value }],
  }));

  const fechar = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const verNaMala = () => router.replace({ pathname: '/mala', params: { aba: 'insignias' } });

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
        <View style={styles.palco}>
          <Animated.View style={[StyleSheet.absoluteFill, estiloLuz]} pointerEvents="none">
            <Svg width={PALCO_W} height={PALCO_H} style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id="luzStatus" cx="50%" cy="48%" rx="50%" ry="50%">
                  <Stop offset="0" stopColor={meta.luz} stopOpacity={0.26} />
                  <Stop offset="0.5" stopColor={meta.luz} stopOpacity={0.08} />
                  <Stop offset="1" stopColor={meta.luz} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Ellipse cx={PALCO_W / 2} cy={112} rx={128} ry={128} fill="url(#luzStatus)" />
            </Svg>
          </Animated.View>

          <Animated.View style={[styles.sombraWrap, estiloSombra]} pointerEvents="none">
            <Svg width={120} height={18}>
              <Defs>
                <RadialGradient id="sombraStatus" cx="50%" cy="50%" rx="50%" ry="50%">
                  <Stop offset="0" stopColor="#000000" stopOpacity={0.65} />
                  <Stop offset="1" stopColor="#000000" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Ellipse cx={60} cy={9} rx={58} ry={8} fill="url(#sombraStatus)" />
            </Svg>
          </Animated.View>

          <Animated.View pointerEvents="none" style={[styles.anelExterno, { borderColor: `${meta.luz}29` }, estiloAnelExt]} />
          <Animated.View pointerEvents="none" style={[styles.anelInterno, estiloAnelInt]} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${nome} — ${meta.materialDetalhe}`}
            onPress={tocarCristal}
            style={styles.emblemaWrap}
          >
            <Animated.View style={[styles.emblemaBox, estiloEmblema]}>
              <EmblemaDeNivel nivel={nivel.id} tamanho={EMBLEMA_TAM} />
              <Animated.View pointerEvents="none" style={[styles.brilhoEspecular, estiloBrilho]} />
            </Animated.View>
          </Pressable>
        </View>

        <Animated.View entering={TEXTO_ENTER} style={styles.textos}>
          <Text variant="Heading/Screen 32" style={styles.titulo} accessibilityRole="header">
            {nome}
          </Text>
          <Text variant="Body/Medium 14" tone="secondary" style={styles.subtitulo}>
            {t('novoStatus.subtitulo', { milhas: nivel.milhas.toLocaleString(locale()), material: meta.material })}
          </Text>
        </Animated.View>

        <Animated.View entering={CARD_ENTER} style={styles.card}>
          <View style={styles.desbloqueioLinha}>
            <Animated.View style={[styles.circuloCheck, estiloCheck]}>
              <Icon name="confirmacao" size={16} color={color.accent.default} />
            </Animated.View>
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
                {status.proximo ? t('novoStatus.proximoNivel', { nome: nomeDoNivel(status.proximo.id) }) : t('novoStatus.nivelMaximo')}
              </Text>
              <Text variant="Caption/Medium 12" tone="accent">
                {status.proximo
                  ? `${milhasTotais.toLocaleString(locale())} / ${status.proximo.milhas.toLocaleString(locale())} mi`
                  : `${milhasTotais.toLocaleString(locale())} mi`}
              </Text>
            </View>
            <View style={styles.trilho}>
              <Animated.View style={[styles.barra, estiloBarra]} />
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
  sombraWrap: {
    position: 'absolute',
    bottom: 12,
    alignItems: 'center',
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
  emblemaBox: {
    width: EMBLEMA_TAM,
    height: EMBLEMA_TAM,
    borderRadius: 42,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brilhoEspecular: {
    position: 'absolute',
    width: 68,
    height: 240,
    backgroundImage: 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.34) 50%, transparent 100%)',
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
    width: '100%',
    height: 5,
    borderRadius: radius.full,
    backgroundColor: color.accent.default,
    transformOrigin: 'left',
  },
  acoes: {
    gap: space[4],
  },
});
