/**
 * Preferências salvas no aparelho. Categorias e tempo também atendem ao onboarding anterior,
 * que continua nas ferramentas de desenvolvimento.
 */
import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import type { PreferenciaDeMeta } from '@/domain/meta/metaDiaria';

import {
  CATEGORIAS_PADRAO,
  META_DIARIA_PADRAO,
  OPCAO_DE_TEMPO_PADRAO,
  planoDoTempo,
  type OpcaoDeTempo,
} from '@/domain/onboarding/plano';
import type { Categoria } from '@/domain/sessao/motivo';

type Respostas = PreferenciaDeMeta & {
  concluido: boolean;
  categorias: Categoria[];
  tempo: OpcaoDeTempo;
  /** O usuário escolheu o tempo no OB4 (pulando o onboarding, o dial abre no padrão do app). */
  tempoEscolhido: boolean;
  avisoDoPrimeiroVooVisto: boolean;
};

const PADRAO: Respostas = {
  concluido: false,
  categorias: [...CATEGORIAS_PADRAO],
  tempo: OPCAO_DE_TEMPO_PADRAO,
  tempoEscolhido: false,
  metaDiariaH: null,
  metaPreservada: null,
  avisoDoPrimeiroVooVisto: false,
};
const CHAVE = 'onboarding';

function lidas(): Respostas {
  try {
    const j = Storage.getItemSync(CHAVE);
    if (!j) return PADRAO;
    const salvo = JSON.parse(j) as Partial<Respostas>;
    return {
      ...PADRAO,
      ...salvo,
      // Perfis que já passaram pelo fluxo antigo já tiveram a oportunidade de ativar os avisos.
      avisoDoPrimeiroVooVisto: salvo.avisoDoPrimeiroVooVisto ?? (salvo.concluido === true),
      metaDiariaH: salvo.metaDiariaH === undefined && salvo.concluido ? META_DIARIA_PADRAO : salvo.metaDiariaH ?? null,
    };
  } catch {
    return PADRAO;
  }
}

export const useOnboarding = create<Respostas & { mudar: (parcial: Partial<Respostas>) => void; recomecar: () => void }>((set, get) => {
  const salvar = () => {
    const { concluido, categorias, tempo, tempoEscolhido, metaDiariaH, metaPreservada, avisoDoPrimeiroVooVisto } = get();
    try {
      Storage.setItemSync(CHAVE, JSON.stringify({ concluido, categorias, tempo, tempoEscolhido, metaDiariaH, metaPreservada, avisoDoPrimeiroVooVisto }));
    } catch {
      // sem persistência: vale só enquanto o app está aberto
    }
  };
  return {
    ...lidas(),
    mudar: (parcial) => {
      set(parcial);
      salvar();
    },
    /** Ferramenta de desenvolvimento: ver o onboarding de novo. */
    recomecar: () => {
      set(PADRAO);
      salvar();
    },
  };
});

/** Tempo em que o dial abre: o do OB4, se a pessoa respondeu. */
export function tempoInicialDoDial(padrao: number): number {
  const { tempo, tempoEscolhido } = useOnboarding.getState();
  return tempoEscolhido ? planoDoTempo(tempo).tempoMin : padrao;
}
