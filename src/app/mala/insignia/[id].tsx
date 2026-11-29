import { useLocalSearchParams } from 'expo-router';

import { TelaInsignia } from '@/features/mala/TelaInsignia';

export default function PaginaInsignia() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <TelaInsignia nivelId={id ?? ''} />;
}

