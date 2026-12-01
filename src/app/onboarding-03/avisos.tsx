import { router } from 'expo-router';

import { useAjustes } from '@/data/preferencias/ajustes';
import { useOnboarding } from '@/data/preferencias/onboarding';
import { TelaAvisos } from '@/features/onboarding/TelaAvisos';

export default function Avisos03() {
  return (
    <TelaAvisos
      onContinuar={(avisoAtivado) => {
        useAjustes.getState().mudar({ avisoDePouso: avisoAtivado });
        useOnboarding.getState().mudar({ avisoDoPrimeiroVooVisto: true });
        router.push('/onboarding-03/plus');
      }}
    />
  );
}
