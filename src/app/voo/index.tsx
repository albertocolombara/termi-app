import { Redirect, useIsFocused } from 'expo-router';

import { useSessaoEmAndamento } from '@/data/sessoes/useSessaoEmAndamento';
import { TelaTempoDeFoco } from '@/features/voo/TelaTempoDeFoco';

export default function NovoVoo() {
  const sessao = useSessaoEmAndamento();
  const focada = useIsFocused();
  if (sessao.isPending) return null;
  if (focada && sessao.data) return <Redirect href="/voo/em-voo" />;
  return <TelaTempoDeFoco />;
}
