import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { CHAVE_HISTORICO } from '@/data/historico/useHistorico';

import { resgateDoDia, resgatarMetaDiaria, type PedidoDeResgate } from './repositorio';

export const CHAVE_META_DIARIA = ['meta-diaria'] as const;

/** Resgate da meta diária para o dia local informado (null se ainda não resgatado). */
export function useResgateDoDia(dia: string) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: [...CHAVE_META_DIARIA, dia],
    queryFn: () => resgateDoDia(db, dia),
  });
}

/** Resgata o bônus da meta diária uma única vez no dia e atualiza saldo/milhas. */
export function useResgatarMetaDiaria() {
  const db = useSQLiteContext();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (pedido: PedidoDeResgate) => resgatarMetaDiaria(db, pedido),
    onSuccess: async (_creditou, pedido) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: [...CHAVE_META_DIARIA, pedido.dia] }),
        qc.invalidateQueries({ queryKey: CHAVE_HISTORICO }),
      ]);
    },
  });
}

