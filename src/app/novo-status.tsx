import { Stack, useLocalSearchParams } from 'expo-router';

import { TelaNovoStatus } from '@/features/milhas/TelaNovoStatus';

/** 05c · Novo status de viajante (modal cerimonial de subida de nível). */
export default function NovoStatus() {
  const { nivel, milhas } = useLocalSearchParams<{ nivel?: string; milhas?: string }>();
  const milhasNum = milhas !== undefined ? Number(milhas) : undefined;
  return (
    <>
      <Stack.Screen options={{ presentation: 'modal', animation: 'fade' }} />
      <TelaNovoStatus nivelId={nivel} milhasParam={milhasNum} />
    </>
  );
}

