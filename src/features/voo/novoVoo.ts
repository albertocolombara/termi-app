/** Estado do fluxo de novo voo (dial → partidas → cartão de embarque). Só memória: nada é conquista. */
import { create } from 'zustand';
import type { Voo } from '@/domain/voos/tipos';

import { guardarUltimoTempoDeFoco, ultimoTempoDeFoco } from '@/data/preferencias/ultimoTempo';
import { MOTIVO_VAZIO, normalizarMotivo, type MotivoDaViagem } from '@/domain/sessao/motivo';

type EtapaDoTesteDeOnboarding = 'aviso' | 'pouso' | null;

type NovoVoo = {
  tempoMin: number;
  vooEscolhido: Voo | null;
  /** Anotado no cartão (03b). Vai para a sessão no embarque (UC-02). */
  motivo: MotivoDaViagem;
  /** Reapresenta o aviso e o convite de meta no app de teste sem redefinir o histórico. */
  etapaDoTesteDeOnboarding: EtapaDoTesteDeOnboarding;
  setTempo: (min: number) => void;
  setVoo: (voo: Voo | null) => void;
  setMotivo: (m: MotivoDaViagem) => void;
  setEtapaDoTesteDeOnboarding: (etapa: EtapaDoTesteDeOnboarding) => void;
};

export const useNovoVoo = create<NovoVoo>((set) => {
  // O dial abre no último tempo escolhido (15 min na primeira vez) e guarda cada nova escolha.
  const setTempo = (tempoMin: number) => {
    guardarUltimoTempoDeFoco(tempoMin);
    set({ tempoMin });
  };

  return {
    tempoMin: ultimoTempoDeFoco(),
    vooEscolhido: null,
    motivo: MOTIVO_VAZIO,
    etapaDoTesteDeOnboarding: null,
    setTempo,
    // O motivo é do usuário, não do avião: continua ao trocar de voo.
    setVoo: (vooEscolhido) => set({ vooEscolhido }),
    setMotivo: (m) => set({ motivo: normalizarMotivo(m) }),
    setEtapaDoTesteDeOnboarding: (etapaDoTesteDeOnboarding) => set({ etapaDoTesteDeOnboarding }),
  };
});
