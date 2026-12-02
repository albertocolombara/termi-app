import { useLocalSearchParams } from 'expo-router';

import type { Plano } from '@/domain/compras/planos';
import { TelaAssinatura } from '@/features/primeira-classe/TelaAssinatura';

function parsePlano(v: string | string[] | undefined): Plano | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s === 'anual' || s === 'mensal' || s === 'vitalicio' ? s : undefined;
}

export default function Assinatura() {
  const { plano } = useLocalSearchParams<{ plano?: string }>();
  return <TelaAssinatura planoForcado={parsePlano(plano)} />;
}

