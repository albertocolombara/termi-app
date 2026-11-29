import { useLocalSearchParams } from 'expo-router';

import { TelaPouso } from '@/features/voo/TelaPouso';

/** E6 · Pousou / E7 · Pousou antes (UC-06, UC-08). */
export default function Pouso() {
  const { id, novoNivel, milhasDepois } = useLocalSearchParams<{ id?: string; novoNivel?: string; milhasDepois?: string }>();
  const milhasNum = milhasDepois !== undefined ? Number(milhasDepois) : undefined;
  return <TelaPouso id={id} novoNivel={novoNivel} milhasDepois={milhasNum} />;
}
