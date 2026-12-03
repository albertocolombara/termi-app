import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, color, InfoBanner, screenGutter, space, Text, TopBar } from '@/ds';
import { t } from '@/i18n';

type Consulta = { data: unknown; isError: boolean; refetch: () => Promise<unknown> };

export function EstadoDaLeitura({ titulo, consultas }: { titulo: string; consultas: Consulta[] }) {
  const insets = useSafeAreaInsets();
  const falhas = consultas.filter((q) => q.data === undefined && q.isError);
  return (
    <View style={{ flex: 1, backgroundColor: color.bg.app, paddingHorizontal: screenGutter, paddingTop: insets.top + space[6], gap: space[20] }}>
      <TopBar title={titulo} onBack={() => router.back()} />
      {falhas.length ? <>
        <InfoBanner message={t('diario.erroLeitura')} />
        <Button variant="secondary" label={t('embarque.tentarDeNovo')} onPress={() => falhas.forEach((q) => void q.refetch())} />
      </> : <>
        <ActivityIndicator color={color.text.secondary} />
        <Text accessibilityLiveRegion="polite" variant="Body/Medium 14">{t('diario.carregando')}</Text>
      </>}
    </View>
  );
}
