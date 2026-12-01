import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { avioesNoAr, avioesParaOGlobo, voosDoPainelDaPrevia } from '@/domain/onboarding/voos';
import { minutosAtePouso } from '@/domain/voos/elegibilidade';
import { CabecalhoDoPainel, color, Icon, LinhaDoPainel, radius, screenGutter, space, Text } from '@/ds';
import { motion, timing } from '@/ds/motion';
import { GloboAoVivo } from '@/globo-rotas/GloboAoVivo';
import { t } from '@/i18n';

import { codigoDoLugar, duracao, duracaoPorExtenso, nomeDoLugar } from '../voo/formato';
import { ContadorPixel } from './ContadorPixel';
import { concluirOnboarding } from './concluirOnboarding';
import { TelaDoOnboarding } from './TelaDoOnboarding';
import { useVooDaPrevia } from './VooDaPrevia';
import { destaqueDoVoo, useVoosDoOnboarding } from './useVoosDoOnboarding';

const ENTRADA_DAS_PARTIDAS = { ...timing(motion.duration.short3), easing: motion.easing.easeOut };

function useVoosComDestaque(intervaloMs: number) {
  const dados = useVoosDoOnboarding(intervaloMs);
  const { voos, aoVivo, agora, ativo } = dados;
  const emExibicao = useIsFocused() && ativo;
  const { voo, fixar } = useVooDaPrevia();

  useEffect(() => {
    if (emExibicao && aoVivo && !voo) fixar(voos, aoVivo);
  }, [agora, aoVivo, emExibicao, fixar, voo, voos]);

  return { ...dados, voo, emExibicao };
}

export function TelaAbertura03() {
  const { width, height } = useWindowDimensions();
  const { voos, aoVivo, agora, consultadoEm, voo, emExibicao } = useVoosComDestaque(5_000);
  const lado = Math.min(width - 2 * screenGutter, Math.round(height * 0.4), 340);
  const avioes = useMemo(() => aoVivo ? avioesParaOGlobo(voos, consultadoEm) : [], [aoVivo, voos, consultadoEm]);
  const total = aoVivo ? avioesNoAr(voos, agora) : 0;
  const destaque = aoVivo && voo && voo.pousoPrevistoEm > agora ? destaqueDoVoo(voo, agora) : null;

  return (
    <TelaDoOnboarding
      rolar
      style={styles.abertura}
      cta={{ label: t('onboarding03.comoFunciona'), onPress: () => router.push('/onboarding-03/voo-de-verdade') }}
      link={{ label: t('onboarding.jaConheco'), onPress: concluirOnboarding }}
    >
      <View style={styles.proposta}>
        <Text variant="Heading/Screen 32" accessibilityRole="header" style={styles.centro}>{t('onboardingV2.aberturaTitulo')}</Text>
        <Text variant="Body/Large 16" tone="secondary" style={styles.centro}>{t('onboarding03.aberturaTexto')}</Text>
      </View>
      <View style={styles.ilustracao}>
        <GloboAoVivo
          key={voo?.hex}
          largura={lado}
          altura={lado}
          avioes={avioes}
          destaque={destaque}
          aparencia="inicio"
          ativo={emExibicao}
          rotuloAcessivel={t(total > 0 ? 'onboarding.globoAoVivo' : 'onboardingV2.globo')}
        />
        {total > 0 ? (
          <>
            <View style={styles.tagAoVivo}>
              <View style={styles.pontoAoVivo} />
              <Text variant="Caption/Regular 12" style={styles.textoAoVivo}>{t('onboarding03.voosAoVivo')}</Text>
            </View>
            <ContadorPixel valor={total} rotuloAcessivel={t('onboarding.avioesNoArAcessivel', { n: total.toLocaleString('pt-BR') })} />
          </>
        ) : null}
      </View>
    </TelaDoOnboarding>
  );
}

export function TelaVooDeVerdade03() {
  const { voos, aoVivo, carregando, agora, voo, emExibicao } = useVoosComDestaque(10_000);
  const [sorteios] = useState(() => Array.from({ length: 5 }, () => Math.random()));
  const lista = useMemo(
    () => aoVivo ? voosDoPainelDaPrevia(voos, voo, agora, sorteios) : [],
    [agora, aoVivo, sorteios, voo, voos],
  );
  const temVoos = lista.length > 0;
  const mostrouPartidas = useRef(false);
  const reduzirMovimento = useReducedMotion();
  const opacidadeDasPartidas = useSharedValue(1);
  const estiloDasPartidas = useAnimatedStyle(() => ({ opacity: opacidadeDasPartidas.get() }));

  useLayoutEffect(() => {
    if (!emExibicao || !temVoos || mostrouPartidas.current) return;
    mostrouPartidas.current = true;
    if (reduzirMovimento) return;
    opacidadeDasPartidas.set(0.7);
    opacidadeDasPartidas.set(withTiming(1, ENTRADA_DAS_PARTIDAS));
  }, [emExibicao, opacidadeDasPartidas, reduzirMovimento, temVoos]);

  return (
    <TelaDoOnboarding
      rolar
      style={styles.vooDeVerdade}
      cta={{ label: t('onboarding.continuar'), onPress: () => router.push('/onboarding-03/previa') }}
    >
      <View style={styles.painel}>
        <View style={styles.cabecalhoPainel}>
          <View style={styles.tituloPainel}>
            <Icon name="departures" size={22} color={color.accent.default} />
            <Text variant="Nav/Title 20">{t('partidas.titulo')}</Text>
          </View>
          <Text variant="Caption/Regular 12" tone="tertiary">{t('onboarding03.painelTexto')}</Text>
        </View>
        {temVoos ? (
          <Animated.View style={estiloDasPartidas}>
            <CabecalhoDoPainel voo={t('partidas.colunaVoo')} destino={t('partidas.colunaDestino')} tempo={t('onboarding03.colunaFoco')} />
            {lista.map((v, i) => {
              const destino = nomeDoLugar(v.destino);
              const min = minutosAtePouso(v, agora);
              return (
                <LinhaDoPainel
                  key={v.hex}
                  codigo={v.callsign}
                  companhia={v.companhiaNome}
                  pais={v.companhiaPais}
                  rota={`${codigoDoLugar(v.origem)} → ${codigoDoLugar(v.destino)}`}
                  destino={destino}
                  tempo={duracao(min)}
                  alternado={i % 2 === 1}
                  accessibilityLabel={t('partidas.linhaAcessivel', { voo: v.callsign, destino, codigo: codigoDoLugar(v.destino), tempo: duracaoPorExtenso(min) })}
                />
              );
            })}
          </Animated.View>
        ) : (
          <Text variant="Body/Small 13" tone="secondary" style={styles.painelVazio} accessibilityLiveRegion="polite">
            {t(carregando ? 'dial.procurando' : 'onboarding03.painelVazio')}
          </Text>
        )}
        {lista.length > 2 ? <View pointerEvents="none" style={styles.degradePainel} /> : null}
      </View>
      <View style={styles.explicacao}>
        <Text variant="Heading/Screen 32" accessibilityRole="header">
          {t('onboarding.noTermi')}{' '}<Text variant="Heading/Screen 32">{t('onboarding.deVerdade')}</Text>
        </Text>
        <Text variant="Body/Medium 14" tone="secondary">{t('onboarding.mundoReal')}</Text>
      </View>
    </TelaDoOnboarding>
  );
}

const styles = StyleSheet.create({
  abertura: { alignItems: 'center', justifyContent: 'center', gap: space[24], paddingTop: space[16], paddingBottom: space[8] },
  proposta: { maxWidth: 280, alignItems: 'center', gap: space[12] },
  centro: { textAlign: 'center' },
  ilustracao: { alignItems: 'center' },
  tagAoVivo: {
    flexDirection: 'row', alignItems: 'center', gap: space[6], paddingHorizontal: space[10], paddingVertical: space[4],
    borderRadius: radius.full, backgroundColor: color.status.successContainer,
  },
  pontoAoVivo: { width: 6, height: 6, borderRadius: radius.full, backgroundColor: color.status.success },
  textoAoVivo: { color: color.status.success },
  vooDeVerdade: { justifyContent: 'space-evenly', gap: space[24], paddingTop: space[20], paddingBottom: space[8] },
  painel: { borderWidth: StyleSheet.hairlineWidth, borderColor: color.border.default, borderRadius: radius.card, overflow: 'hidden' },
  degradePainel: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: 92,
    backgroundImage: `linear-gradient(180deg, transparent 0%, ${color.bg.app} 100%)`,
  },
  cabecalhoPainel: { gap: space[4], padding: space[16] },
  tituloPainel: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  painelVazio: { paddingHorizontal: space[16], paddingBottom: space[16] },
  explicacao: { gap: space[12] },
});
