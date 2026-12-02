/**
 * Bottom sheet de Meta diária alcançada (Figma 05b / 903:15366 e I1c / 900:5691).
 *
 * Dois estados:
 * - Ainda não resgatado hoje: botão primário amarelo centralizado sem seta "Resgatar bônus" (credita 1× no dia).
 * - Já resgatado hoje: botão secundário centralizado sem seta "Fechar" (reabrir o bloco só consulta o bônus).
 *
 * Ao resgatar, executa uma micro-celebração de ~460ms (UI thread, transform + opacity apenas, respeitando
 * reduzir movimento): pulso no medalhão + anel de expansão verde + pop escalonado nos valores de milhas e $.
 */
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { DOLARES_BONUS_POR_HORA, MILHAS_BONUS_POR_HORA, multiplicadorDaMeta, recompensaDaMeta } from '@/domain/meta/metaDiaria';
import type { Classe } from '@/domain/sessao/duracao';
import { BottomSheet, Button, color, haptic, Icon, radius, space, Text } from '@/ds';
import { motion } from '@/ds/motion';
import { t } from '@/i18n';

export type FolhaMetaDiariaProps = {
  visivel: boolean;
  metaH: number;
  jaResgatado: boolean;
  resgatando?: boolean;
  /** Classe atual do usuário: no Plus o bônus vale em dobro. */
  classe?: Classe;
  onResgatar: () => void;
  onFechar: () => void;
};

const TEMPO_CELEBRACAO_MS = 460;

export function FolhaMetaDiaria({ visivel, metaH, jaResgatado, resgatando, classe = 'economica', onResgatar, onFechar }: FolhaMetaDiariaProps) {
  const { milhas, dolares } = recompensaDaMeta(metaH, classe);
  const multiplicador = multiplicadorDaMeta(classe);
  const reduced = useReducedMotion();
  const [celebrando, setCelebrando] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (!visivel && celebrando) setCelebrando(false);

  // Valores animados (apenas transform e opacity — 100% UI thread)
  const entrada = useSharedValue(1);
  const medalhaoEscala = useSharedValue(1);
  const haloEscala = useSharedValue(0.95);
  const haloOpacidade = useSharedValue(0);
  const milhasEscala = useSharedValue(1);
  const milhasY = useSharedValue(0);
  const dolaresEscala = useSharedValue(1);
  const dolaresY = useSharedValue(0);
  const brilhoCard = useSharedValue(0);

  useEffect(() => {
    if (!visivel) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    if (reduced) {
      entrada.set(1);
      return;
    }
    // Entrada sutil do conteúdo sem scale(0): começa em 0.94 + opacity 0
    entrada.set(0);
    entrada.set(withTiming(1, { duration: 240, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
  }, [visivel, reduced, entrada]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const tocarResgatar = () => {
    if (jaResgatado || resgatando || celebrando) return;
    haptic.sucesso();

    if (reduced) {
      onResgatar();
      return;
    }

    setCelebrando(true);

    // 1. Medalhão dá um pulso elástico + halo verde expande e desaparece
    medalhaoEscala.set(
      withSequence(
        withTiming(1.14, { duration: 140, easing: motion.easing.easeOut }),
        withSpring(1, { duration: 320, dampingRatio: 0.65 }),
      ),
    );
    haloEscala.set(0.95);
    haloOpacidade.set(0.85);
    haloEscala.set(withTiming(1.85, { duration: 420, easing: motion.easing.easeOut }));
    haloOpacidade.set(withTiming(0, { duration: 420, easing: motion.easing.easeOut }));

    // 2. Pop escalonado nos valores (+milhas e +$) + flash âmbar sutil no card
    milhasEscala.set(
      withSequence(
        withTiming(1.09, { duration: 150, easing: motion.easing.easeOut }),
        withSpring(1, { duration: 280, dampingRatio: 0.78 }),
      ),
    );
    milhasY.set(
      withSequence(
        withTiming(-4, { duration: 150, easing: motion.easing.easeOut }),
        withSpring(0, { duration: 280, dampingRatio: 0.8 }),
      ),
    );

    dolaresEscala.set(
      withDelay(
        50,
        withSequence(
          withTiming(1.11, { duration: 150, easing: motion.easing.easeOut }),
          withSpring(1, { duration: 280, dampingRatio: 0.75 }),
        ),
      ),
    );
    dolaresY.set(
      withDelay(
        50,
        withSequence(
          withTiming(-5, { duration: 150, easing: motion.easing.easeOut }),
          withSpring(0, { duration: 280, dampingRatio: 0.8 }),
        ),
      ),
    );

    brilhoCard.set(
      withSequence(
        withTiming(1, { duration: 160, easing: motion.easing.easeOut }),
        withTiming(0, { duration: 280, easing: motion.easing.easeOut }),
      ),
    );

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onResgatar();
    }, TEMPO_CELEBRACAO_MS);
  };

  const estiloEntrada = useAnimatedStyle(() => ({
    opacity: entrada.get(),
    transform: [{ scale: 0.94 + entrada.get() * 0.06 }],
  }));

  const estiloMedalhao = useAnimatedStyle(() => ({
    transform: [{ scale: medalhaoEscala.get() }],
  }));

  const estiloHalo = useAnimatedStyle(() => ({
    opacity: haloOpacidade.get(),
    transform: [{ scale: haloEscala.get() }],
  }));

  const estiloMilhas = useAnimatedStyle(() => ({
    transform: [{ translateY: milhasY.get() }, { scale: milhasEscala.get() }],
  }));

  const estiloDolares = useAnimatedStyle(() => ({
    transform: [{ translateY: dolaresY.get() }, { scale: dolaresEscala.get() }],
  }));

  const estiloBrilhoCard = useAnimatedStyle(() => ({
    opacity: brilhoCard.get(),
  }));

  return (
    <BottomSheet
      visible={visivel}
      onClose={onFechar}
      footer={
        jaResgatado ? (
          <Button variant="secondary" size="medium" icon={null} label={t('metaDiaria.fechar')} onPress={onFechar} />
        ) : (
          <Button
            variant="primary"
            size="medium"
            icon={null}
            label={celebrando ? t('metaDiaria.resgatado') : t('metaDiaria.resgatar')}
            disabled={resgatando || celebrando}
            onPress={tocarResgatar}
          />
        )
      }
    >
      <Animated.View style={[styles.corpo, estiloEntrada]}>
        <View style={styles.cabecalho}>
          <View style={styles.medalhaoWrap}>
            <Animated.View pointerEvents="none" style={[styles.halo, estiloHalo]} />
            <Animated.View style={[styles.medalhao, estiloMedalhao]}>
              <Icon name="confirmacao" size={24} color={color.status.success} />
            </Animated.View>
          </View>
          <View style={styles.textos}>
            <Text variant="Heading/Sheet 22" accessibilityRole="header" style={styles.centralizado}>
              {t('metaDiaria.alcancada')}
            </Text>
            <Text variant="Body/Medium 14" tone="tertiary" style={styles.subtitulo}>
              {t('metaDiaria.subtitulo', { h: metaH })}
            </Text>
          </View>
        </View>

        <View style={styles.cartaoRecompensa}>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.brilhoCard, estiloBrilhoCard]} />
          <Animated.View style={[styles.coluna, estiloMilhas]}>
            <Text variant="Heading/Data 24" style={styles.valor}>
              {`+${milhas.toLocaleString('pt-BR')}`}
            </Text>
            <Text variant="Caption/Regular 12" tone="tertiary">
              {t('metaDiaria.milhasBonus')}
            </Text>
          </Animated.View>
          <View style={styles.divisor} />
          <Animated.View style={[styles.coluna, estiloDolares]}>
            <Text variant="Heading/Data 24" tone="accent" style={styles.valor}>
              {`+$${dolares}`}
            </Text>
            <Text variant="Caption/Regular 12" tone="tertiary">
              {t('metaDiaria.paraSouvenirs')}
            </Text>
          </Animated.View>
        </View>

        <Text variant="Caption/Regular 12" tone="muted" style={styles.centralizado}>
          {t(multiplicador === 2 ? 'metaDiaria.regraPlus' : 'metaDiaria.regra', {
            h: metaH,
            milhas: MILHAS_BONUS_POR_HORA * multiplicador,
            dolares: DOLARES_BONUS_POR_HORA * multiplicador,
          })}
        </Text>
      </Animated.View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  corpo: { gap: space[16], paddingTop: space[4], paddingBottom: space[4] },
  cabecalho: { alignItems: 'center', gap: space[12] },
  medalhaoWrap: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: color.status.success,
    backgroundColor: 'rgba(68, 206, 50, 0.10)',
  },
  medalhao: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(68, 206, 50, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(68, 206, 50, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { alignItems: 'center', gap: space[6], paddingHorizontal: space[8] },
  centralizado: { textAlign: 'center' },
  subtitulo: { textAlign: 'center', lineHeight: 20 },
  cartaoRecompensa: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space[16],
    paddingHorizontal: space[12],
    borderRadius: radius.card,
    backgroundColor: color.bg.app,
    overflow: 'hidden',
  },
  brilhoCard: {
    backgroundColor: 'rgba(255, 198, 41, 0.14)',
  },
  coluna: { flex: 1, alignItems: 'center', gap: space[4] },
  valor: { fontWeight: '600' },
  divisor: { width: StyleSheet.hairlineWidth, height: 34, backgroundColor: color.border.subtle },
});
