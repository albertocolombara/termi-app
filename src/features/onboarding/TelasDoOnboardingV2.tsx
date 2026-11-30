import { useMemo, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useIsFocused } from 'expo-router';

import { useOnboarding } from '@/data/preferencias/onboarding';
import { avioesParaOGlobo } from '@/domain/onboarding/voos';
import { color, radius, screenGutter, space, Text } from '@/ds';
import { GloboAoVivo } from '@/globo-rotas/GloboAoVivo';
import { t } from '@/i18n';

import { TelaDoOnboarding } from './TelaDoOnboarding';
import { useDestaque, useVoosDoOnboarding } from './useVoosDoOnboarding';

function abrirInicio() {
  useOnboarding.getState().mudar({ concluido: true });
  router.dismissTo('/');
}

export function TelaAberturaV2() {
  const { width } = useWindowDimensions();
  const focada = useIsFocused();
  const { voos, consultadoEm, ativo, aoVivo } = useVoosDoOnboarding(60_000);
  const [altura, setAltura] = useState(0);
  const lado = Math.min(altura, width - 2 * screenGutter);
  const avioes = useMemo(() => aoVivo ? avioesParaOGlobo(voos, consultadoEm) : [], [aoVivo, voos, consultadoEm]);
  const destaque = useDestaque(voos, consultadoEm, consultadoEm);

  return (
    <TelaDoOnboarding
      rolar
      cta={{ label: t('onboardingV2.verPrevia'), onPress: () => router.push('/onboarding-v2/previa') }}
      link={{ label: t('onboarding.jaConheco'), onPress: abrirInicio }}
      style={styles.tela}
    >
      <View style={styles.texto}>
        <Text variant="Heading/Screen 32" accessibilityRole="header" style={styles.centro}>{t('onboardingV2.aberturaTitulo')}</Text>
        <Text variant="Body/Large 16" tone="secondary" style={styles.centro}>{t('onboardingV2.aberturaTexto')}</Text>
      </View>
      <View style={styles.globo} onLayout={(e) => setAltura(e.nativeEvent.layout.height)}>
        {lado > 0 ? (
          <GloboAoVivo
            largura={lado}
            altura={lado}
            avioes={avioes}
            destaque={aoVivo ? destaque : null}
            raioRelativo={0.47}
            ativo={ativo && focada}
            rotuloAcessivel={t(aoVivo ? 'onboarding.globoAoVivo' : 'onboardingV2.globo')}
          />
        ) : null}
      </View>
    </TelaDoOnboarding>
  );
}

export function TelaPreviaV2() {
  const { width, height } = useWindowDimensions();
  const larguraDaJanela = Math.min(width - 2 * screenGutter, Math.round(height * 0.42));

  return (
    <TelaDoOnboarding
      rolar
      cta={{
        label: t('onboardingV2.escolherMeuTempo'),
        onPress: () => {
          abrirInicio();
          router.push('/voo');
        },
      }}
      link={{ label: t('onboardingV2.irParaInicio'), onPress: abrirInicio }}
      style={styles.tela}
    >
      <View style={styles.resumoDaPrevia}>
        <View style={{ gap: space[4] }}>
          <Text variant="Caption/Regular 12" tone="tertiary">{t('onboardingV2.previaRotulo')}</Text>
          <Text variant="Body/Medium 14">{t('onboardingV2.previaRota')}</Text>
        </View>
        <Text variant="Heading/Data 24">{t('onboardingV2.previaTempo')}</Text>
      </View>
      <View style={{ gap: space[8] }}>
        <Text variant="Heading/Sheet 22" accessibilityRole="header">{t('onboardingV2.previaTitulo')}</Text>
        <Text variant="Body/Small 13" tone="secondary">{t('onboardingV2.previaTexto')}</Text>
      </View>
      <View style={styles.previa}>
        <Image
          source={require('../../../assets/janela/miniatura_so-janela.jpg')}
          accessible
          accessibilityLabel={t('onboardingV2.previaImagem')}
          style={[styles.janela, { width: larguraDaJanela }]}
        />
      </View>
    </TelaDoOnboarding>
  );
}

const styles = StyleSheet.create({
  tela: { gap: space[20], paddingTop: space[24] },
  texto: { gap: space[12], alignItems: 'center' },
  centro: { textAlign: 'center' },
  globo: { flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center' },
  resumoDaPrevia: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[12] },
  previa: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  janela: { aspectRatio: 3 / 4, borderRadius: radius.card, backgroundColor: color.bg.flight },
});
