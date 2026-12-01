import { concluirOnboarding } from '@/features/onboarding/concluirOnboarding';
import { TelaPrimeiraClasse } from '@/features/primeira-classe/TelaPrimeiraClasse';

export default function Plus03() {
  return <TelaPrimeiraClasse onFechar={concluirOnboarding} variante="onboarding" />;
}
