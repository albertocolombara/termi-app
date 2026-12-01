import { router } from 'expo-router';

import { TelaPrimeiraClasse } from '@/features/primeira-classe/TelaPrimeiraClasse';

export default function Plus03() {
  return <TelaPrimeiraClasse onFechar={() => router.dismissTo('/')} mostrarContinuarNaEconomica={false} />;
}
