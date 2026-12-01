import { router } from 'expo-router';

import { useOnboarding } from '@/data/preferencias/onboarding';
import { TelaAvisos } from '@/features/onboarding/TelaAvisos';

export default function Avisos03() {
  return (
    <TelaAvisos
      variante="notificacoes"
      onContinuar={() => {
        useOnboarding.getState().mudar({ avisoDoPrimeiroVooVisto: true });
        router.push('/onboarding-03/plus');
      }}
    />
  );
}
