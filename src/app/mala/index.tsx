import { useLocalSearchParams } from 'expo-router';

import { TelaMala } from '@/features/mala/TelaMala';

export default function Mala() {
  const { aba } = useLocalSearchParams<{ aba?: string }>();
  return <TelaMala abaInicial={aba === 'insignias' ? 'insignias' : 'souvenirs'} />;
}
