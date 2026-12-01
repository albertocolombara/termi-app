import { router } from 'expo-router';

import { TelaComoAjuda } from '@/features/onboarding/TelaComoAjuda';

export default function ComoAjuda03() {
  return <TelaComoAjuda onContinuar={() => router.push('/onboarding-03/avisos')} />;
}
