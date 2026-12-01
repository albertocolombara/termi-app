import { Stack } from 'expo-router';

import { color } from '@/ds';
import { VooDaPreviaProvider } from '@/features/onboarding/VooDaPrevia';

export default function LayoutOnboarding03() {
  return (
    <VooDaPreviaProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: color.bg.app } }} />
    </VooDaPreviaProvider>
  );
}
