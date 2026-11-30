import { Stack } from 'expo-router';

import { color } from '@/ds';

export default function LayoutDoOnboardingV2() {
  return <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: color.bg.app } }} />;
}
