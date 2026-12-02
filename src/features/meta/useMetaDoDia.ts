import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useVoosEncerrados } from '@/data/historico/useHistorico';
import { useResgateDoDia } from '@/data/meta/useMetaDiaria';
import { useOnboarding } from '@/data/preferencias/onboarding';
import { alterarMeta, chaveDoDia, metaDiariaAlcancada, metaVigente } from '@/domain/meta/metaDiaria';
import type { MetaDiariaH } from '@/domain/onboarding/plano';

function useDiaLocal() {
  const [dia, setDia] = useState(() => chaveDoDia(Date.now()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const atualizar = () => {
      clearTimeout(timer);
      const agora = Date.now();
      setDia(chaveDoDia(agora));
      const amanha = new Date(agora);
      amanha.setHours(24, 0, 0, 0);
      timer = setTimeout(atualizar, amanha.getTime() - agora);
    };
    atualizar();
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') atualizar();
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return dia;
}

export function useMetaDoDia() {
  const dia = useDiaLocal();
  const voos = useVoosEncerrados();
  const resgate = useResgateDoDia(dia);
  const metaDiariaH = useOnboarding((s) => s.metaDiariaH);
  const metaPreservada = useOnboarding((s) => s.metaPreservada);
  const mudar = useOnboarding((s) => s.mudar);
  const metaDoDia = (resgate.data?.metaH as MetaDiariaH | undefined) ?? metaVigente({ metaDiariaH, metaPreservada }, dia);
  const minutosHoje = (voos.data ?? []).reduce((total, voo) =>
    chaveDoDia(voo.encerrouEm) === dia ? total + voo.minutosFoco : total, 0);
  const jaFocou = minutosHoje > 0 || !!resgate.data || metaPreservada?.dia === dia;
  const metaAlcancada = metaDoDia !== null && (!!resgate.data || metaDiariaAlcancada(minutosHoje, metaDoDia));
  const podeSalvar = voos.isSuccess && resgate.isSuccess && !voos.isFetching && !resgate.isFetching;

  function salvarMeta(nova: MetaDiariaH) {
    if (!podeSalvar || chaveDoDia(Date.now()) !== dia) return false;
    mudar(alterarMeta(nova, dia, metaDoDia, jaFocou));
    return true;
  }

  return { dia, voos, resgate, metaDoDia, metaDiariaH, minutosHoje, jaFocou, metaAlcancada, podeSalvar, salvarMeta };
}
