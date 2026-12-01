import { router } from 'expo-router';

import { TelaAvisos } from '@/features/onboarding/TelaAvisos';

export default function Avisos03() {
  return <TelaAvisos onContinuar={() => router.push('/onboarding-03/plus')} />;
}
