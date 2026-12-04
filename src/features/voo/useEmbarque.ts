/**
 * Etapas reais da tela de embarque (UC-02 passos 7–8; UC-03).
 *
 * 1. Localizar o avião: relê o cache de voos e confere se o voo ainda está no ar (UC-02 E2).
 * 2. Baixar a paisagem da rota: blocos do R2 da posição atual até o destino (A4: pode falhar).
 * 3. Preparar a janela: grava a sessão (uma transação), agenda os avisos e mostra a notificação fixa.
 *
 * Nada é gravado antes da etapa 3: cancelar o embarque não deixa registro (UC-02 A5). Se a pessoa
 * sai da tela depois da gravação e antes de o voo abrir (voltar durante "preparando" ou na animação do
 * embarque), a sessão vira `cancelado` e os avisos saem: não conta no diário (Alberto, build-46).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useQueryClient } from '@tanstack/react-query';

import { env } from '@/config/env';
import { baixarBlocos } from '@/data/blocos/baixarBlocos';
import { baixarNuvensDaRota } from '@/data/nuvens/nuvens';
import { useAjustes } from '@/data/preferencias/ajustes';
import { cancelarEmbarque, criarSessao, SessaoJaEmAndamento, sessaoEmAndamento } from '@/data/sessoes/repositorio';
import { CHAVE_HISTORICO } from '@/data/historico/useHistorico';
import { CHAVE_SESSAO_EM_ANDAMENTO } from '@/data/sessoes/useSessaoEmAndamento';
import { buscarVoosDisponiveis, type VoosDisponiveis } from '@/data/voos/useVoos';
import { nuvensDaRota } from '@/domain/janela/nuvens';
import { MOTIVO_VAZIO } from '@/domain/sessao/motivo';
import { agendaDePausas, horariosDasPausas } from '@/domain/sessao/pausas';
import { blocosSuficientes, camadasParaBaixar, dividirBlocos, MINUTOS_NO_EMBARQUE } from '@/domain/voos/blocosDaRota';
import { mesmoVoo, voosElegiveis } from '@/domain/voos/elegibilidade';
import { distanciaKm } from '@/domain/voos/geo';
import { projetar } from '@/domain/voos/projecao';
import type { Voo } from '@/domain/voos/tipos';
import { agendarAvisosDoVoo, cancelarAvisos, esconderNotificacaoFixa, mostrarNotificacaoFixa } from '@/services/avisos';

import { useClasse } from '@/services/compras';

import { codigoDoLugar, nomeDoLugar } from './formato';
import { useNovoVoo } from './novoVoo';

export type EtapaDoEmbarque =
  | { tipo: 'localizando' }
  | { tipo: 'baixando'; voo: Voo; faltaKm: number; feitos: number; total: number }
  | { tipo: 'preparando'; voo: Voo; faltaKm: number; comGlobo: boolean }
  | { tipo: 'paisagem-falhou'; voo: Voo; faltaKm: number }
  | { tipo: 'retomar' }
  | { tipo: 'erro-gravacao' }
  | { tipo: 'voo-sumiu' }
  | { tipo: 'sem-internet' }
  | { tipo: 'embarcou'; sessaoId: string };

export function useEmbarque({ caminhoRapido }: { caminhoRapido: boolean }) {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const classe = useClasse();
  const classeAtual = useRef(classe);
  useEffect(() => { classeAtual.current = classe; }, [classe]);
  const { vooEscolhido, tempoMin, motivo, setMotivo, setVoo } = useNovoVoo();
  const ajustes = useAjustes();
  const [etapa, setEtapa] = useState<EtapaDoEmbarque>({ tipo: 'localizando' });
  const controle = useRef<AbortController | null>(null);
  const vooRef = useRef<{ voo: Voo; faltaKm: number; vooDeOntem: boolean } | null>(null);
  /** Sessão gravada neste embarque e se o voo chegou a abrir (`confirmarEmbarque`). */
  const sessaoGravada = useRef<string | null>(null);
  const vooAbriu = useRef(false);

  const descartar = useCallback(
    async (sessaoId: string) => {
      await cancelarEmbarque(db, sessaoId, Date.now());
      // Sempre, mesmo se outra chamada já cancelou: o agendamento pode ter terminado depois dela.
      await cancelarAvisos().catch(() => {});
      esconderNotificacaoFixa();
      await queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO_EM_ANDAMENTO });
      await queryClient.invalidateQueries({ queryKey: CHAVE_HISTORICO });
    },
    [db, queryClient],
  );
  const descartarRef = useRef(descartar);
  useEffect(() => {
    descartarRef.current = descartar;
  }, [descartar]);

  const retomar = useCallback(async (sinal: AbortSignal) => {
    const sessao = await sessaoEmAndamento(db);
    if (!sessao || sinal.aborted) return false;
    queryClient.setQueryData(CHAVE_SESSAO_EM_ANDAMENTO, sessao);
    setEtapa({ tipo: 'retomar' });
    return true;
  }, [db, queryClient]);

  const preparar = useCallback(
    async (localizado: Voo, faltaKm: number, vooDeOntem: boolean, comGlobo: boolean, sinal: AbortSignal) => {
      if (sinal.aborted) return;
      const embarcouEm = Date.now();
      const selecao = useNovoVoo.getState();
      const cache = queryClient.getQueryData<VoosDisponiveis>(['voos', 'disponiveis']);
      const candidatos = (cache?.voos ?? [localizado]).filter((v) => mesmoVoo(v, localizado));
      const voo = voosElegiveis(candidatos, selecao.tempoMin, embarcouEm, classeAtual.current)[0]?.voo;
      if (!voo || !selecao.vooEscolhido || !mesmoVoo(voo, selecao.vooEscolhido) ||
          (cache && (cache.origem === 'ontem') !== vooDeOntem)) {
        setEtapa({ tipo: 'voo-sumiu' });
        return;
      }
      setEtapa({ tipo: 'preparando', voo, faltaKm, comGlobo });
      const pousoPrevistoEm = voo.pousoPrevistoEm;
      const duracaoMin = Math.round((pousoPrevistoEm - embarcouEm) / 60_000);
      const intervaloServico = ajustes.comecarSemPausas ? 'desligado' : ajustes.servicoDeBordo;
      const agenda = agendaDePausas(duracaoMin, intervaloServico);
      let sessaoId: string;
      try {
        sessaoId = await criarSessao(db, {
          voo, embarcouEm, pousoPrevistoEm, pausas: agenda, intervaloServico,
          motivo: caminhoRapido ? MOTIVO_VAZIO : motivo, vooDeOntem, comGlobo,
        });
      } catch (erro) {
        if (sinal.aborted) return;
        if (erro instanceof SessaoJaEmAndamento || /database is locked/i.test(String(erro))) {
          if (await retomar(sinal).catch(() => false) || sinal.aborted) return;
        }
        setEtapa({ tipo: 'erro-gravacao' });
        return;
      }
      sessaoGravada.current = sessaoId;
      if (sinal.aborted) {
        // Cancelou enquanto gravava: não vira voo.
        await descartar(sessaoId);
        return;
      }
      const pausas = horariosDasPausas(embarcouEm, agenda);
      try {
        if (sinal.aborted) throw new Error('cancelado');
        await agendarAvisosDoVoo({ pousoEm: pousoPrevistoEm, minutosDeVoo: duracaoMin, cidadeDestino: nomeDoLugar(voo.destino), pausas, avisoDePouso: ajustes.avisoDePouso, somDoServico: ajustes.somDoServico });
        mostrarNotificacaoFixa(`${codigoDoLugar(voo.origem)} → ${codigoDoLugar(voo.destino)}`, pousoPrevistoEm);
      } catch {
        // Sem permissão de avisos o voo segue; os Ajustes avisam que os avisos podem não tocar (UC-05 E1).
      }
      if (sinal.aborted) {
        await descartar(sessaoId);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: CHAVE_SESSAO_EM_ANDAMENTO });
      setMotivo(MOTIVO_VAZIO);
      setVoo(null);
      setEtapa({ tipo: 'embarcou', sessaoId });
    },
    [ajustes, caminhoRapido, db, descartar, motivo, queryClient, retomar, setMotivo, setVoo],
  );

  const baixar = useCallback(
    async (voo: Voo, faltaKm: number, vooDeOntem: boolean, sinal: AbortSignal) => {
      const agora = Date.now();
      // Só os primeiros minutos da rota seguram o embarque; o resto baixa durante o voo (useBlocosDoVoo).
      const limite = Math.min(voo.pousoPrevistoEm, agora + MINUTOS_NO_EMBARQUE * 60_000);
      const blocos = dividirBlocos(projetar(voo, agora), projetar(voo, limite), voo.destino, camadasParaBaixar(ajustes.qualidadeDaJanela)).noEmbarque;
      setEtapa({ tipo: 'baixando', voo, faltaKm, feitos: 0, total: blocos.length });
      const r = await baixarBlocos(blocos, (p) => setEtapa({ tipo: 'baixando', voo, faltaKm, ...p }), sinal);
      if (sinal.aborted) return;
      // Nuvens reais da rota inteira (~0,3 a 1 MB). Se falhar, a janela usa as nuvens geradas.
      await baixarNuvensDaRota(nuvensDaRota(projetar(voo, agora), voo.destino), sinal).catch(() => {});
      if (sinal.aborted) return;
      if (!blocosSuficientes(r.total, r.falhas)) {
        vooRef.current = { voo, faltaKm, vooDeOntem };
        setEtapa({ tipo: 'paisagem-falhou', voo, faltaKm });
        return;
      }
      await preparar(voo, faltaKm, vooDeOntem, false, sinal);
    },
    [ajustes.qualidadeDaJanela, preparar],
  );

  const comecar = useCallback(async () => {
    controle.current?.abort();
    const c = new AbortController();
    controle.current = c;
    setEtapa({ tipo: 'localizando' });
    try {
      if (await retomar(c.signal) || c.signal.aborted) return;
    } catch {
      if (!c.signal.aborted) setEtapa({ tipo: 'erro-gravacao' });
      return;
    }
    let dados;
    try {
      dados = await queryClient.fetchQuery({
        queryKey: ['voos', 'disponiveis'],
        queryFn: ({ signal }) => buscarVoosDisponiveis(env.flightCacheUrl, Date.now(), env.flightCacheMaxAgeMin, signal),
        staleTime: 0,
      });
    } catch {
      if (!c.signal.aborted) setEtapa({ tipo: 'sem-internet' });
      return;
    }
    if (c.signal.aborted) return;
    const agora = Date.now();
    const candidatos = vooEscolhido ? dados.voos.filter((v) => mesmoVoo(v, vooEscolhido)) : [];
    const voo = voosElegiveis(candidatos, tempoMin, agora, classe)[0]?.voo;
    if (!voo) {
      setEtapa({ tipo: 'voo-sumiu' });
      return;
    }
    const faltaKm = distanciaKm(projetar(voo, agora), voo.destino);
    await baixar(voo, faltaKm, dados.origem === 'ontem', c.signal);
  }, [baixar, classe, queryClient, retomar, tempoMin, vooEscolhido]);

  useEffect(() => {
    // Começa uma vez ao abrir a tela; ao sair, cancela o que estiver em andamento.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    comecar();
    return () => {
      controle.current?.abort();
      // Saiu da tela com a sessão gravada mas sem abrir o voo: o embarque não aconteceu.
      const id = sessaoGravada.current;
      if (id && !vooAbriu.current) void descartarRef.current(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tentarDeNovo = useCallback(() => {
    const v = vooRef.current;
    if (!v) return;
    vooRef.current = null;
    const c = new AbortController();
    controle.current = c;
    return baixar(v.voo, v.faltaKm, v.vooDeOntem, c.signal);
  }, [baixar]);

  const embarcarComGlobo = useCallback(() => {
    const v = vooRef.current;
    if (!v) return;
    vooRef.current = null;
    const c = new AbortController();
    controle.current = c;
    return preparar(v.voo, v.faltaKm, v.vooDeOntem, true, c.signal);
  }, [preparar]);

  const cancelar = useCallback(() => controle.current?.abort(), []);
  /** Chamado pela tela no instante em que abre o voo: a partir daqui sair não cancela nada. */
  const confirmarEmbarque = useCallback(() => {
    vooAbriu.current = true;
  }, []);

  return { etapa, tentarDeNovo, embarcarComGlobo, cancelar, confirmarEmbarque, recomecar: comecar };
}
