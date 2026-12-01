import { useMemo, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router, useIsFocused } from 'expo-router';

import { projetar } from '@/domain/voos/projecao';
import { color, radius, screenGutter, SegmentedControl, space, Text } from '@/ds';
import { Globo } from '@/globo/Globo';
import { GloboAoVivo } from '@/globo-rotas/GloboAoVivo';
import { t } from '@/i18n';

import { duracao, duracaoPorExtenso, horaLocal, nomeDoLugar } from '../voo/formato';
import { useRelogio } from '../voo/useRelogio';
import { TelaDoOnboarding } from './TelaDoOnboarding';
import { JanelaDoVoo } from './TelaJanela';
import { useVooDaPrevia } from './VooDaPrevia';
import { usePaisagemDaJanela } from './useVoosDoOnboarding';

type Vista = 'janela' | 'globo';

export function TelaPrevia03() {
  const { width } = useWindowDimensions();
  const focada = useIsFocused();
  const { agora, ativo } = useRelogio(1000);
  const { voo } = useVooDaPrevia();
  const [vista, setVista] = useState<Vista>('janela');
  const [altura, setAltura] = useState(0);
  const [alturaDoPainel, setAlturaDoPainel] = useState(0);
  const emExibicao = focada && ativo;
  usePaisagemDaJanela(voo, emExibicao);

  const larguraDaJanela = Math.max(width, Math.round(altura * 3 / 4));
  const destino = voo ? nomeDoLugar(voo.destino) : null;
  const chegada = voo ? horaLocal(voo.pousoPrevistoEm) : null;
  const passouDoHorario = voo !== null && agora >= voo.pousoPrevistoEm;
  const instante = voo ? Math.min(agora, voo.pousoPrevistoEm) : agora;
  const posicao = useMemo(() => voo ? projetar(voo, instante) : null, [voo, instante]);
  const restantes = voo ? Math.max(0, Math.ceil((voo.pousoPrevistoEm - agora) / 60_000)) : 0;
  const titulo = passouDoHorario ? 'onboarding03.vooPara' : 'onboarding03.aBordoPara';
  const descricao = passouDoHorario ? 'onboarding03.previsaoPassou' : 'onboarding03.previaTexto';

  return (
    <TelaDoOnboarding
      style={styles.conteudo}
      cta={{ label: t('onboarding.continuar'), onPress: () => router.push('/onboarding-03/como-ajuda') }}
    >
      <View style={styles.palco} onLayout={(e) => setAltura(e.nativeEvent.layout.height)}>
        {emExibicao && altura > 0 ? (
          vista === 'janela' ? (
            voo ? (
              <View style={[styles.janela, { left: (width - larguraDaJanela) / 2 }]}>
                <JanelaDoVoo voo={voo} agora={instante} largura={larguraDaJanela} comAsa={false} />
              </View>
            ) : (
              <Image source={require('../../../assets/janela/miniatura_so-janela.jpg')} style={styles.imagem} resizeMode="cover" />
            )
          ) : voo && posicao ? (
            <Globo
              width={width}
              height={altura}
              aviao={posicao}
              origem={{ lat: voo.origem.lat, lon: voo.origem.lon, nome: nomeDoLugar(voo.origem) }}
              destino={{ lat: voo.destino.lat, lon: voo.destino.lon, nome: nomeDoLugar(voo.destino) }}
              modo="planeta"
              instante={instante}
              topoDosControles={alturaDoPainel + space[12]}
            />
          ) : (
            <View style={styles.globoVazio}>
              <GloboAoVivo largura={width} altura={altura} rotuloAcessivel={t('onboardingV2.globo')} ativo={emExibicao} />
            </View>
          )
        ) : null}
        <View pointerEvents="none" style={styles.degradeTopo} />
        <View pointerEvents="none" style={styles.degradeBase} />
        <View style={styles.painel} pointerEvents="box-none" onLayout={(e) => setAlturaDoPainel(e.nativeEvent.layout.height)}>
          <View style={styles.painelEsquerdo} pointerEvents="box-none">
            {voo ? (
              <Text variant="Caption/Regular 12" tone="secondary" numberOfLines={1}>
                {[voo.callsign, voo.companhiaNome].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
            <SegmentedControl
              segments={[
                { value: 'janela', label: t('emVoo.janela'), icon: 'window' },
                { value: 'globo', label: t('emVoo.globo'), icon: 'globe' },
              ]}
              value={vista}
              onChange={setVista}
            />
          </View>
          {chegada ? (
            <View
              style={styles.relogio}
              accessible
              accessibilityLabel={passouDoHorario
                ? t('onboarding03.pousoPrevistoAs', { hora: chegada })
                : t('emVoo.pousaEmAcessivel', { duracao: duracaoPorExtenso(restantes), hora: chegada })}
            >
              <Text variant="Heading/Screen 32">{passouDoHorario ? chegada : duracao(restantes)}</Text>
              <Text variant="Caption/Regular 12" tone="tertiary">
                {passouDoHorario ? t('onboarding03.pousoPrevisto') : t('emVoo.pousoAs', { hora: chegada })}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.legenda}>
        <View style={styles.pilula}>
          <Text variant="Caption/Medium 12" tone="secondary">{t('onboardingV2.previaRotulo')}</Text>
        </View>
        <Text variant="Heading/Data 24" accessibilityRole="header">
          {destino ? t(titulo, { destino }) : t('onboarding03.semVooTitulo')}
        </Text>
        <Text variant="Body/Medium 14" tone="secondary">
          {t(voo ? descricao : 'onboarding03.semVooTexto')}
        </Text>
      </View>
    </TelaDoOnboarding>
  );
}

const styles = StyleSheet.create({
  conteudo: { paddingHorizontal: 0, paddingTop: 0 },
  palco: { flex: 1, minHeight: 0, overflow: 'hidden', backgroundColor: color.bg.flight },
  janela: { position: 'absolute', top: 0 },
  imagem: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  globoVazio: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  degradeTopo: {
    position: 'absolute', top: 0, left: 0, right: 0, height: '32%',
    backgroundImage: `linear-gradient(180deg, ${color.bg.flight} 0%, transparent 100%)`,
  },
  degradeBase: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: '30%',
    backgroundImage: `linear-gradient(180deg, transparent 0%, ${color.bg.app} 100%)`,
  },
  painel: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: screenGutter, paddingTop: space[12], flexDirection: 'row', justifyContent: 'space-between', gap: space[8] },
  painelEsquerdo: { flex: 1, alignItems: 'flex-start', gap: space[6] },
  relogio: { alignItems: 'flex-end', gap: space[2] },
  legenda: { paddingHorizontal: screenGutter, gap: space[8] },
  pilula: { alignSelf: 'flex-start', borderRadius: radius.full, paddingHorizontal: space[10], paddingVertical: space[4], backgroundColor: color.surface.card },
});
