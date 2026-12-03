import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';

import { useOnboarding } from '@/data/preferencias/onboarding';
import { useTemVooEncerrado } from '@/data/historico/useHistorico';
import { useSessaoEmAndamento } from '@/data/sessoes/useSessaoEmAndamento';
import { TelaInicio } from '@/features/inicio/TelaInicio';

/**
 * Primeira abertura: onboarding (UC-01). Quem já voou (app atualizado, com histórico ou voo em
 * andamento) não passa por ele: o onboarding fica marcado como visto.
 */
export default function Inicio() {
  const concluido = useOnboarding((s) => s.concluido);
  const mudar = useOnboarding((s) => s.mudar);
  const voos = useTemVooEncerrado(!concluido);
  const sessao = useSessaoEmAndamento();
  const jaVoou = voos.data === true || !!sessao.data;
  const carregando = voos.isPending || sessao.isPending;

  const pouso = sessao.data?.pousoPrevistoEm;
  useFocusEffect(useCallback(() => {
    if (pouso == null) return;
    let abriu = false;
    const verificar = () => {
      if (!abriu && AppState.currentState === 'active' && Date.now() >= pouso) {
        abriu = true;
        router.push('/voo/em-voo');
      }
    };
    verificar();
    const timer = setTimeout(verificar, Math.max(0, pouso - Date.now()));
    const sub = AppState.addEventListener('change', verificar);
    return () => { clearTimeout(timer); sub.remove(); };
  }, [pouso]));

  useEffect(() => {
    if (!concluido && jaVoou) mudar({ concluido: true, avisoDoPrimeiroVooVisto: true });
  }, [concluido, jaVoou, mudar]);

  if (!concluido && !jaVoou) {
    if (carregando) return null;
    if (voos.isError || sessao.isError) return <TelaInicio />;
    return <Redirect href="/onboarding-03" />;
  }
  return <TelaInicio />;
}
