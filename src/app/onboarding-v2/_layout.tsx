import { Redirect, Stack } from 'expo-router';

import { mostrarFerramentasDev } from '@/config/env';
import { color } from '@/ds';

export default function LayoutDoOnboardingV2() {
  if (!mostrarFerramentasDev) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: color.bg.app } }} />;
}
