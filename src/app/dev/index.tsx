import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mostrarFerramentasDev } from '@/config/env';
import { useOnboarding } from '@/data/preferencias/onboarding';
import { META_DIARIA_PADRAO } from '@/domain/onboarding/plano';
import { ActionRow, color, screenGutter, space, ToggleRow, TopBar } from '@/ds';
import { FolhaMetaDiaria } from '@/features/meta/FolhaMetaDiaria';
import { useNovoVoo } from '@/features/voo/novoVoo';
import { t } from '@/i18n';
import { useClasse, useTrocarClasseDeTeste } from '@/services/compras';

function abrirOnboardingDeTeste(rota: '/onboarding-03' | '/onboarding-v2' | '/onboarding') {
  const voo = useNovoVoo.getState();
  const testarPrimeiroVoo = rota === '/onboarding-v2';
  if (testarPrimeiroVoo) voo.setTempo(25);
  voo.setEtapaDoTesteDeOnboarding(testarPrimeiroVoo ? 'aviso' : null);
  router.push(rota);
}

/** Ferramentas de desenvolvimento (só em builds de teste). Saíram do Início com o Início v3. */
export default function FerramentasDev() {
  const insets = useSafeAreaInsets();
  const classe = useClasse();
  const trocarClasse = useTrocarClasseDeTeste();
  const metaDiariaH = useOnboarding((s) => s.metaDiariaH) ?? META_DIARIA_PADRAO;
  const [testandoMeta, setTestandoMeta] = useState(false);

  if (!mostrarFerramentasDev) return <Redirect href="/" />;

  return (
    <ScrollView
      style={{ backgroundColor: color.bg.app }}
      contentContainerStyle={{ paddingTop: insets.top + space[6], paddingBottom: insets.bottom + space[24], paddingHorizontal: screenGutter, gap: space[24] }}
    >
      <TopBar title={t('comum.voltar')} onBack={() => router.back()} />
      <View style={{ gap: space[8] }}>
        <ToggleRow
          title={t('dev.primeiraClasse')}
          description={t('dev.primeiraClasseDescricao')}
          value={classe === 'primeira'}
          onChange={(v) => trocarClasse(v ? 'primeira' : 'economica')}
        />
        <ActionRow
          icon="confirmacao"
          title="Bônus da meta diária"
          description="Testar animação da recompensa (sem alterar saldo)"
          onPress={() => setTestandoMeta(true)}
        />
        <ActionRow
          icon="suitcaseLine"
          title="Novo status de viajante"
          description="Prévia da tela de subida de nível (Explorador · Platina)"
          onPress={() => router.push({ pathname: '/novo-status', params: { nivel: 'explorador', milhas: '15420' } })}
        />
        <ActionRow
          icon="confirmacao"
          title="P4 · Compra concluída"
          description="Prévia da tela de boas-vindas do Termi Plus (anual)"
          onPress={() => router.push({ pathname: '/compra-concluida', params: { plano: 'anual' } })}
        />
        <ActionRow
          icon="gerenciarAssinatura"
          title="P5 · Gerenciar assinatura"
          description="Prévia da gestão de plano recorrente (anual)"
          onPress={() => router.push({ pathname: '/assinatura', params: { plano: 'anual' } })}
        />
        <ActionRow
          icon="gerenciarAssinatura"
          title="P5b · Assinatura vitalícia"
          description="Prévia da gestão do plano vitalício (compra única)"
          onPress={() => router.push({ pathname: '/assinatura', params: { plano: 'vitalicio' } })}
        />
        <ActionRow icon="settings" title={t('dev.diagnostico')} description={t('dev.diagnosticoDescricao')} onPress={() => router.push('/dev/diagnostico')} />
        <ActionRow icon="settings" title={t('dev.designSystem')} description={t('dev.designSystemDescricao')} onPress={() => router.push('/dev/design-system')} />
        <ActionRow icon="windowView" title={t('dev.janela')} description={t('dev.janelaDescricao')} onPress={() => router.push('/dev/janela')} />
        <ActionRow icon="globe" title={t('dev.globo')} description={t('dev.globoDescricao')} onPress={() => router.push('/dev/globo')} />
        <ActionRow icon="crewServiceTile" title={t('dev.avisos')} description={t('dev.avisosDescricao')} onPress={() => router.push('/dev/avisos')} />
        <ActionRow icon="help" title={t('dev.onboarding03')} description={t('dev.onboarding03Descricao')} onPress={() => abrirOnboardingDeTeste('/onboarding-03')} />
        <ActionRow
          icon="help"
          title={t('dev.onboardingV2')}
          description={t('dev.onboardingV2Descricao')}
          onPress={() => abrirOnboardingDeTeste('/onboarding-v2')}
        />
        <ActionRow icon="help" title={t('dev.onboarding')} description={t('dev.onboardingDescricao')} onPress={() => abrirOnboardingDeTeste('/onboarding')} />
        <ActionRow icon="plane" title={t('dev.voos')} description={t('dev.voosDescricao')} onPress={() => router.push('/dev/voos')} />
      </View>

      <FolhaMetaDiaria
        visivel={testandoMeta}
        metaH={metaDiariaH}
        jaResgatado={false}
        classe={classe}
        onResgatar={() => setTestandoMeta(false)}
        onFechar={() => setTestandoMeta(false)}
      />
    </ScrollView>
  );
}
