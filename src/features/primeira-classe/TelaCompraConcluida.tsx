/**
 * P4 · Compra concluída (Figma 1124:7854 · seção 09 · Paywall). PRD: RF-39, RN-21; UC-13.
 *
 * Mostra a comemoração do Termi (`pouso`), a marca Plus + selo verde de assinatura ativa,
 * o resumo honesto do período grátis / lembrete / compra única e as ações "Continuar" e
 * "Gerenciar assinatura".
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  cubicBezier,
  FadeInUp,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AVISO_ANTES_DA_COBRANCA_DIAS,
  emReais,
  PRECO_CENTAVOS,
  type Plano,
} from '@/domain/compras/planos';
import { Button, color, haptic, Plus, radius, screenGutter, space, Text } from '@/ds';
import { motion } from '@/ds/motion';
import { concluirOnboarding } from '@/features/onboarding/concluirOnboarding';
import { TermiAnimado } from '@/features/termi/TermiAnimado';
import { locale, t } from '@/i18n';
import { useAssinatura } from '@/services/compras';

function formatarDataCurta(ms: number): string {
  try {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
      .format(new Date(ms))
      .replace(/\.(\s|$)/g, '$1');
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

const TERMI_PRESS_TRANSITION = {
  transform: [{ scale: 1 }],
  opacity: 1,
  transitionProperty: ['transform', 'opacity'] as string[],
  transitionDuration: motion.duration.press,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};

export function TelaCompraConcluida({
  planoForcado,
  origem,
}: {
  planoForcado?: Plano;
  origem?: 'onboarding';
} = {}) {
  // Hora fixada na montagem: a regra de pureza do React não aceita Date.now() durante a renderização.
  const [agora] = useState(() => Date.now());
  const insets = useSafeAreaInsets();
  const reduzir = useReducedMotion();
  const assinatura = useAssinatura(planoForcado);
  const [comemorarTick, setComemorarTick] = useState(1);
  const [termiPressionado, setTermiPressionado] = useState(false);

  useEffect(() => {
    haptic.sucesso();
  }, []);

  const preco = emReais(PRECO_CENTAVOS[assinatura.plano]);
  const vitalicio = assinatura.plano === 'vitalicio';
  const mensal = assinatura.plano === 'mensal';

  const resumoTitulo = vitalicio
    ? t('compraConcluida.acessoVitalicioTitulo')
    : mensal
      ? t('compraConcluida.planoMensalAtivo')
      : t('compraConcluida.testeGratisAte', { data: formatarDataCurta(assinatura.fimDoTesteEm ?? agora) });

  const resumoTexto = vitalicio
    ? t('compraConcluida.avisoVitalicio', { preco })
    : mensal
      ? t('compraConcluida.avisoMensal', { data: formatarDataCurta(assinatura.proximaCobrancaEm ?? agora), preco })
      : t('compraConcluida.avisoAnual', {
          data: formatarDataCurta(assinatura.lembreteEm ?? agora),
          aviso: AVISO_ANTES_DA_COBRANCA_DIAS,
          preco,
        });

  const continuar = () => {
    if (origem === 'onboarding') {
      concluirOnboarding();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const gerenciar = () => {
    router.replace(planoForcado ? { pathname: '/assinatura', params: { plano: planoForcado } } : '/assinatura');
  };

  const entrada = (delayMs: number) =>
    reduzir ? undefined : FadeInUp.duration(motion.duration.medium2).delay(delayMs).easing(motion.easing.easeOut);

  return (
    <View style={[styles.tela, { paddingTop: insets.top + space[16], paddingBottom: insets.bottom + space[16] }]}>
      <ScrollView
        style={{ flex: 1, width: '100%' }}
        contentContainerStyle={styles.palco}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Animated.View entering={entrada(0)} style={styles.termiWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('compraConcluida.termiRotulo')}
            onPressIn={() => setTermiPressionado(true)}
            onPressOut={() => setTermiPressionado(false)}
            onPress={() => {
              haptic.selecao();
              if (!reduzir) setComemorarTick((n) => n + 1);
            }}
          >
            <Animated.View
              style={[
                TERMI_PRESS_TRANSITION,
                termiPressionado && (reduzir ? styles.termiPressionadoReduzido : styles.termiPressionado),
              ]}
            >
              <TermiAnimado comemorar={comemorarTick} tamanho={196} rotulo={t('compraConcluida.termiRotulo')} />
            </Animated.View>
          </Pressable>
        </Animated.View>

        <Animated.View entering={entrada(60)} style={styles.statusRow}>
          <Plus />
          <View style={styles.badgeAtivo}>
            <View style={styles.pontoVerde} />
            <Text variant="Caption/Medium 12" style={styles.textoAtivo}>
              {vitalicio ? t('compraConcluida.statusVitalicia') : t('compraConcluida.statusAtiva')}
            </Text>
          </View>
        </Animated.View>

        <Animated.View entering={entrada(110)} style={styles.textos}>
          <Text variant="Heading/Screen 32" style={styles.titulo} accessibilityRole="header">
            {t('compraConcluida.titulo')}
          </Text>
          <Text variant="Body/Medium 14" tone="secondary" style={styles.subtitulo}>
            {t('compraConcluida.subtitulo')}
          </Text>
        </Animated.View>

        <Animated.View entering={entrada(160)} style={styles.cartaoResumo}>
          <View style={styles.resumoCabecalho}>
            <View style={styles.pontoVerde} />
            <Text variant="Label/Strong 14">{resumoTitulo}</Text>
          </View>
          <Text variant="Body/Small 13" tone="tertiary" style={styles.resumoTexto}>
            {resumoTexto}
          </Text>
        </Animated.View>
      </ScrollView>

      <Animated.View entering={entrada(200)} style={styles.rodape}>
        <Button label={t('compraConcluida.continuar')} onPress={continuar} />
        <Button
          variant="link"
          size="small"
          label={t('compraConcluida.gerenciar')}
          onPress={gerenciar}
          style={{ alignSelf: 'center' }}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: color.bg.app,
    alignItems: 'center',
  },
  palco: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: screenGutter,
    paddingVertical: space[16],
    gap: space[20],
  },
  termiWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  termiPressionado: {
    transform: [{ scale: 0.96 }],
  },
  termiPressionadoReduzido: {
    opacity: 0.85,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[10],
  },
  badgeAtivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[6],
    paddingHorizontal: space[12],
    paddingVertical: space[6],
    borderRadius: radius.full,
    backgroundColor: color.status.successContainer,
  },
  pontoVerde: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: color.status.success,
  },
  textoAtivo: {
    color: color.status.success,
  },
  textos: {
    alignItems: 'center',
    gap: space[10],
    maxWidth: 340,
  },
  titulo: {
    fontSize: 28,
    lineHeight: 34,
    textAlign: 'center',
  },
  subtitulo: {
    textAlign: 'center',
    lineHeight: 21,
  },
  cartaoResumo: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    padding: space[16],
    gap: space[8],
  },
  resumoCabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[8],
  },
  resumoTexto: {
    lineHeight: 19,
  },
  rodape: {
    width: '100%',
    maxWidth: 440,
    paddingHorizontal: screenGutter,
    paddingTop: space[8],
    gap: space[6],
  },
});
