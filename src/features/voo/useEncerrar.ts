/**
 * Encerra a sessão (pouso ou pousar antes), credita numa transação e abre a tela de pouso.
 * UC-06 e UC-08. Depois do encerramento, os avisos e a notificação fixa saem.
 */
import { useCallback, useRef } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useQueryClient } from '@tanstack/react-query';

import { CHAVE_HISTORICO } from '@/data/historico/useHistorico';
import { encerrarSessao, type SessaoGravada } from '@/data/sessoes/repositorio';
import { CHAVE_SESSAO_EM_ANDAMENTO } from '@/data/sessoes/useSessaoEmAndamento';
import { fimPousandoAntes, fimPousando } from '@/domain/sessao/encerramento';
import { rendimentos } from '@/domain/sessao/rendimentos';
import { subiuDeNivel } from '@/domain/status/niveis';
import { cancelarAvisos, esconderNotificacaoFixa } from '@/services/avisos';
import { useClasse } from '@/services/compras';

export function useEncerrar(sessao: SessaoGravada) {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const classe = useClasse();
  const emAndamento = useRef(false);

  return useCallback(
    /** `continuacao`: fim de "Continuar até o pouso" (RN-09a), com os minutos a mais. */
    async (tipo: 'pouso' | 'pousar-antes', agora = Date.now(), continuacao?: { desde: number }) => {
      if (emAndamento.current) return;
      emAndamento.current = true;
      try {
        const antesRow = await db.getFirstAsync<{ total: number | null }>(
          `SELECT COALESCE((SELECT SUM(milhas) FROM sessoes WHERE resultado IN ('pousou', 'pousou_antes')), 0)
                + COALESCE((SELECT SUM(milhas) FROM resgates_meta_diaria), 0) AS total`,
        );
        const milhasAntes = antesRow?.total ?? 0;

        const fim = tipo === 'pouso' ? (continuacao ? fimPousando(sessao, agora, continuacao.desde) : fimPousando(sessao)) : fimPousandoAntes(sessao, agora);
        const rend = rendimentos(fim, classe);
        await encerrarSessao(db, { sessaoId: sessao.id, tipo, encerrouEm: fim.encerrouEm, rendimentos: rend, voo: sessao.voo });

        const milhasDepois = milhasAntes + rend.milhas;
        const novoNivel = subiuDeNivel(milhasAntes, milhasDepois);

        // Pousar antes cancela o aviso de pouso; no pouso ele já tocou ou é inútil.
        await cancelarAvisos();
        try {
          esconderNotificacaoFixa();
        } catch {
          // módulo nativo ausente (ex.: testes): nada a esconder
        }
        await queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO_EM_ANDAMENTO });
        // Início, diário e estatísticas passam a mostrar o voo novo.
        await queryClient.invalidateQueries({ queryKey: CHAVE_HISTORICO });
        router.replace({
          pathname: '/voo/pouso',
          params: novoNivel ? { id: sessao.id, novoNivel: novoNivel.id, milhasDepois: String(milhasDepois) } : { id: sessao.id },
        });
      } finally {
        emAndamento.current = false;
      }
    },
    [classe, db, queryClient, sessao],
  );
}
