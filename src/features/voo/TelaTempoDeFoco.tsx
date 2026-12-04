/**
 * 01 · Tempo de foco (dial). PRD: RF-09 a RF-11, RN-01, RN-02, RN-12, RN-20; UC-02.
 * Estados: carregando, sem internet ou erro, dados ao vivo, voo de ontem, nenhum voo no tempo escolhido.
 */
import { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useVoosEncerrados } from '@/data/historico/useHistorico';
import { useOnboarding } from '@/data/preferencias/onboarding';
import { useVoosDisponiveis } from '@/data/voos/useVoos';
import { DURACAO_MAXIMA_ECONOMICA_MIN } from '@/domain/sessao/duracao';
import { barrasDoDial } from '@/domain/voos/dial';
import { voosElegiveis } from '@/domain/voos/elegibilidade';
import { Button, color, InfoBanner, LinhaDoPainel, radius, screenGutter, Skeleton, space, Text, TopBar } from '@/ds';
import { t } from '@/i18n';
import { useClasse } from '@/services/compras';

import { FolhaAvisoDoPrimeiroVoo, useAvisoDoPrimeiroVoo } from './AvisoDoPrimeiroVoo';
import { DialDeTempo, LegendaDoDial, TAMANHO_DO_DIAL } from './DialDeTempo';
import { duracao, nomeDoLugar } from './formato';
import { useNovoVoo } from './novoVoo';
import { SeletorDeTempo } from './SeletorDeTempo';

/** Legenda (14) + espaço até o dial (4). */
const ALTURA_DA_LEGENDA = 18;

export function TelaTempoDeFoco() {
  const insets = useSafeAreaInsets();
  const classe = useClasse();
  const { tempoMin, setTempo, setVoo } = useNovoVoo();
  const avisoVisto = useOnboarding((s) => s.avisoDoPrimeiroVooVisto);
  const testarOnboarding = useNovoVoo((s) => s.etapaDoTesteDeOnboarding !== null);
  const historico = useVoosEncerrados();
  const semPouso = historico.data?.every((v) => v.resultado !== 'pousou') === true;
  const fluxoDoPrimeiroVoo = !avisoVisto || semPouso || testarOnboarding;
  const { solicitarEmbarque, folha } = useAvisoDoPrimeiroVoo((voo) => {
    setVoo(voo);
    router.push('/voo/embarque?rapido=1');
  });
  const [seletor, setSeletor] = useState(false);
  // Sem rolagem (Alberto, build-47): o dial ocupa o espaço que sobra e encolhe se precisar.
  const { width } = useWindowDimensions();
  const [alturaDoDial, setAlturaDoDial] = useState(0);
  const ladoDoDial = Math.floor(Math.min(TAMANHO_DO_DIAL, width - 2 * screenGutter, alturaDoDial - ALTURA_DA_LEGENDA));
  const q = useVoosDisponiveis();

  const agora = q.data?.consultadoEm ?? 0;
  const voos = useMemo(() => q.data?.voos ?? [], [q.data]);
  const barras = useMemo(() => barrasDoDial(voos, agora, tempoMin), [voos, agora, tempoMin]);
  const elegiveis = useMemo(() => voosElegiveis(voos, tempoMin, agora, classe), [voos, tempoMin, agora, classe]);
  const daPrimeira = classe === 'economica' && tempoMin > DURACAO_MAXIMA_ECONOMICA_MIN;
  const maisProximo = elegiveis[0];
  const irParaPartidas = () => router.push('/voo/partidas');
  const sugestao = fluxoDoPrimeiroVoo ? maisProximo : undefined;

  let banner;
  if (q.isPending)
    banner = (
      <View key="carregando" style={{ alignSelf: 'center' }} accessible accessibilityLabel={t('dial.procurando')}>
        <Skeleton width={168} height={32} borderRadius={radius.full} />
      </View>
    );
  else if (q.isError) banner = <InfoBanner message={t('dial.semInternet')} />;
  else if (daPrimeira) banner = <InfoBanner message={t('dial.primeiraClasse')} />;
  else if (elegiveis.length === 0) banner = <InfoBanner message={t('dial.nenhumVoo')} />;
  else if (q.data?.origem === 'ontem')
    banner = (
      <View
        style={{
          alignSelf: 'stretch',
          gap: space[4],
          paddingVertical: space[10],
          paddingHorizontal: space[14],
          borderRadius: radius.card,
          backgroundColor: color.surface.card,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[8] }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color.status.warning }} />
          <Text variant="Caption/Medium 12" style={{ fontSize: 12.5, flexShrink: 1 }}>
            {t(elegiveis.length === 1 ? 'dial.umDeOntem' : 'dial.variosDeOntem', { n: elegiveis.length })}
          </Text>
        </View>
        <Text variant="Caption/Regular 12" tone="tertiary">
          {t('dial.vooDeOntem')}
        </Text>
      </View>
    );
  else if (sugestao) {
    const { voo, minutosAtePouso: minutos } = sugestao;
    const destino = nomeDoLugar(voo.destino);
    const rota = `${nomeDoLugar(voo.origem)} → ${destino}`;
    banner = (
      <LinhaDoPainel
        compacto
        codigo={voo.callsign}
        companhia={voo.companhiaNome}
        pais={voo.companhiaPais}
        destino={destino}
        rota={rota}
        tempo={duracao(minutos)}
        accessibilityLabel={t('onboardingV2.vooSugerido', { rota, tempo: duracao(minutos) })}
        onPress={() => solicitarEmbarque(voo)}
      />
    );
  } else
    banner = (
      <View
        style={{
          alignSelf: 'center',
          maxWidth: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: space[8],
          paddingVertical: space[8],
          paddingHorizontal: space[14],
          borderRadius: radius.full,
          backgroundColor: color.surface.card,
        }}
      >
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color.status.success }} />
        <Text variant="Caption/Medium 12" style={{ fontSize: 12.5, flexShrink: 1 }}>
          {t(elegiveis.length === 1 ? 'dial.umVoo' : 'dial.voosNoAr', { n: elegiveis.length })}
        </Text>
      </View>
    );

  const podeSeguir = !daPrimeira && !q.isPending && !q.isError;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg.app }}>
      <View
        style={{
          flex: 1,
          paddingTop: insets.top + space[6],
          paddingBottom: insets.bottom + space[16],
          paddingHorizontal: screenGutter,
          gap: space[16],
        }}
      >
        <View style={{ flex: 1, gap: space[16] }}>
          <TopBar title={t('comum.voltar')} onBack={() => router.back()} step={fluxoDoPrimeiroVoo ? undefined : 1} />
          <View style={{ gap: space[6] }}>
            <Text variant="Heading/Data 24" style={{ fontSize: 26, lineHeight: 32, letterSpacing: -0.78, fontWeight: '500' }} accessibilityRole="header">
              {t(fluxoDoPrimeiroVoo ? 'onboardingV2.tempoTitulo' : 'dial.titulo')}
            </Text>
            <Text variant="Body/Small 13" tone="tertiary">
              {t(fluxoDoPrimeiroVoo ? 'onboardingV2.tempoTexto' : 'dial.subtitulo')}
            </Text>
          </View>
          <View
            style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', gap: space[4] }}
            onLayout={(e) => setAlturaDoDial(Math.floor(e.nativeEvent.layout.height))}
          >
            {ladoDoDial > 0 ? (
              <>
                <DialDeTempo
                  tamanho={ladoDoDial}
                  minutos={tempoMin}
                  barras={barras}
                  classe={classe}
                  onChange={setTempo}
                  onToqueNoCentro={() => setSeletor(true)}
                />
                <LegendaDoDial deOntem={q.data?.origem === 'ontem'} />
              </>
            ) : null}
          </View>
          {banner}
        </View>
        <View style={{ gap: space[4] }}>
          {q.isError ? (
            <Button variant="secondary" icon={null} label={t('embarque.tentarDeNovo')} loading={q.isFetching} onPress={() => q.refetch()} />
          ) : sugestao && podeSeguir ? (
            <Button
              label={t('onboardingV2.embarcarComTempo', { tempo: duracao(sugestao.minutosAtePouso) })}
              onPress={() => solicitarEmbarque(sugestao.voo)}
            />
          ) : (
            <Button label={t('dial.encontrarVoos')} disabled={!podeSeguir} onPress={irParaPartidas} />
          )}
          {podeSeguir && maisProximo ? (
            <Button
              variant="link"
              size="medium"
              style={{ alignSelf: 'center' }}
              label={sugestao ? t('onboardingV2.verOutrosVoos') : t('dial.maisProximo', { tempo: duracao(maisProximo.minutosAtePouso) })}
              onPress={sugestao ? irParaPartidas : () => solicitarEmbarque(maisProximo.voo)}
            />
          ) : null}
        </View>
      </View>
      <SeletorDeTempo
        key={String(seletor)}
        visivel={seletor}
        inicial={tempoMin}
        classe={classe}
        onFechar={() => setSeletor(false)}
        onConfirmar={(m) => {
          setTempo(m);
          setSeletor(false);
        }}
      />
      <FolhaAvisoDoPrimeiroVoo {...folha} />
    </View>
  );
}
