import { Stack, useLocalSearchParams } from 'expo-router';

import type { Plano } from '@/domain/compras/planos';
import { TelaCompraConcluida } from '@/features/primeira-classe/TelaCompraConcluida';

function parsePlano(v: string | string[] | undefined): Plano | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s === 'anual' || s === 'mensal' || s === 'vitalicio' ? s : undefined;
}

export default function CompraConcluida() {
  const { plano, origem } = useLocalSearchParams<{ plano?: string; origem?: string }>();
  const origemValida = origem === 'onboarding' ? 'onboarding' : undefined;
  return (
    <>
      <Stack.Screen options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <TelaCompraConcluida planoForcado={parsePlano(plano)} origem={origemValida} />
    </>
  );
}

