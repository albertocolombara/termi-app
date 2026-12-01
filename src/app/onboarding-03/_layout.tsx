import { Redirect, Stack } from 'expo-router';

import { mostrarFerramentasDev } from '@/config/env';
import { color } from '@/ds';
import { VooDaPreviaProvider } from '@/features/onboarding/VooDaPrevia';

export default function LayoutOnboarding03() {
  if (!mostrarFerramentasDev) return <Redirect href="/" />;
  return (
    <VooDaPreviaProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: color.bg.app } }} />
    </VooDaPreviaProvider>
  );
}
