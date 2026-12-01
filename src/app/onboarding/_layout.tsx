import { Redirect, Stack } from 'expo-router';

import { mostrarFerramentasDev } from '@/config/env';
import { color } from '@/ds';

/** Onboarding (OB1–OB10). Fica numa pilha própria: ao terminar, o Início substitui a pilha inteira. */
export default function LayoutDoOnboarding() {
  if (!mostrarFerramentasDev) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: color.bg.app } }} />;
}
