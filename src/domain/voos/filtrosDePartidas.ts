import { luzPelaElevacao, sun, type LuzDaJanela } from '@/domain/janela/sol';

import { projetar } from './projecao';
import type { Voo } from './tipos';

export type FiltroDeLuz = 'qualquer' | LuzDaJanela;

export type FiltrosPlus = { mala: boolean; paisNovo: boolean; luz: FiltroDeLuz };

export const FILTROS_PLUS_INICIAIS: Readonly<FiltrosPlus> = { mala: false, paisNovo: false, luz: 'qualquer' };

export function temFiltroPlus({ mala, paisNovo, luz }: FiltrosPlus): boolean {
  return mala || paisNovo || luz !== 'qualquer';
}

export function filtrarPorPaisNovo<T extends { voo: Voo }>(lista: readonly T[], paisesVisitados: ReadonlySet<string>): T[] {
  return lista.filter(({ voo }) => {
    const pais = voo.destino.pais?.trim().toUpperCase();
    return !!pais && !paisesVisitados.has(pais);
  });
}

const INTERVALO_DA_PROJECAO_MS = 5 * 60_000;

/** Amostra o trecho restante até o pouso. Dia e noite indicam a luz predominante; o crepúsculo pode ocorrer em qualquer ponto. */
export function filtrarPorLuz<T extends { voo: Voo }>(lista: T[], filtro: FiltroDeLuz, agora: number): T[] {
  if (filtro === 'qualquer') return lista;

  return lista.filter(({ voo }) => {
    const restante = voo.pousoPrevistoEm - agora;
    if (!Number.isFinite(restante) || restante <= 0) return false;
    const intervalos = Math.ceil(restante / INTERVALO_DA_PROJECAO_MS);
    let amostrasComALuz = 0;

    for (let i = 0; i <= intervalos; i++) {
      const instante = agora + (restante * i) / intervalos;
      const { lat, lon } = projetar(voo, instante);
      const elevacao = sun(instante, lat, lon).el * 180 / Math.PI;
      if (!Number.isFinite(elevacao) || luzPelaElevacao(elevacao) !== filtro) continue;
      if (filtro === 'crepusculo') return true;
      amostrasComALuz++;
    }

    return amostrasComALuz * 2 > intervalos + 1;
  });
}
