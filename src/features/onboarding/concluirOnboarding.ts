import { router } from 'expo-router';

import { useOnboarding } from '@/data/preferencias/onboarding';

export function concluirOnboarding() {
  useOnboarding.getState().mudar({ concluido: true });
  router.dismissTo('/');
}
