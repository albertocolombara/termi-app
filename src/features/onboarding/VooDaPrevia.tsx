import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { fixarVooDaPrevia } from '@/domain/onboarding/voos';
import type { Voo } from '@/domain/voos/tipos';

const ContextoDoVoo = createContext<{
  voo: Voo | null;
  fixar: (voos: readonly Voo[], aoVivo: boolean) => void;
} | null>(null);

/** A escolha dura enquanto esta abertura e suas telas estiverem na pilha. */
export function VooDaPreviaProvider({ children }: { children: ReactNode }) {
  const [voo, setVoo] = useState<Voo | null>(null);
  const fixar = useCallback((voos: readonly Voo[], aoVivo: boolean) => {
    const agora = Date.now();
    const sorteio = Math.random();
    setVoo((atual) => fixarVooDaPrevia(atual, aoVivo, voos, agora, sorteio));
  }, []);
  const valor = useMemo(() => ({ voo, fixar }), [voo, fixar]);
  return <ContextoDoVoo.Provider value={valor}>{children}</ContextoDoVoo.Provider>;
}

export function useVooDaPrevia() {
  const contexto = useContext(ContextoDoVoo);
  if (contexto === null) throw new Error('Voo da prévia disponível na pilha do Onboarding 03.');
  return contexto;
}
