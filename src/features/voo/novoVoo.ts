/** Estado do fluxo de novo voo (dial → partidas → cartão de embarque). Só memória: nada é conquista. */
import { create } from 'zustand';

import { tempoInicialDoDial } from '@/data/preferencias/onboarding';
import { MOTIVO_VAZIO, normalizarMotivo, type MotivoDaViagem } from '@/domain/sessao/motivo';

type EtapaDoTesteDeOnboarding = 'aviso' | 'pouso' | null;

type NovoVoo = {
  tempoMin: number;
  vooHex: string | null;
  /** Anotado no cartão (03b). Vai para a sessão no embarque (UC-02). */
  motivo: MotivoDaViagem;
  /** Reapresenta o aviso e o convite de meta no app de teste sem redefinir o histórico. */
  etapaDoTesteDeOnboarding: EtapaDoTesteDeOnboarding;
  iniciarTempo: (jaVoou: boolean) => void;
  setTempo: (min: number) => void;
  setVoo: (hex: string | null) => void;
  setMotivo: (m: MotivoDaViagem) => void;
  setEtapaDoTesteDeOnboarding: (etapa: EtapaDoTesteDeOnboarding) => void;
};

export const useNovoVoo = create<NovoVoo>((set) => {
  let tempoIniciado = false;
  const setTempo = (tempoMin: number) => {
    tempoIniciado = true;
    set({ tempoMin });
  };

  return {
    tempoMin: tempoInicialDoDial(25),
    vooHex: null,
    motivo: MOTIVO_VAZIO,
    etapaDoTesteDeOnboarding: null,
    // O aviso pode ser visto antes do primeiro voo. Só o histórico muda o tempo padrão.
    iniciarTempo: (jaVoou) => {
      if (!tempoIniciado) setTempo(tempoInicialDoDial(jaVoou ? 50 : 25));
    },
    setTempo,
    // O motivo é do usuário, não do avião: continua ao trocar de voo.
    setVoo: (vooHex) => set({ vooHex }),
    setMotivo: (m) => set({ motivo: normalizarMotivo(m) }),
    setEtapaDoTesteDeOnboarding: (etapaDoTesteDeOnboarding) => set({ etapaDoTesteDeOnboarding }),
  };
});
