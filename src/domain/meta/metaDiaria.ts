/**
 * Regras puras da meta diária e da recompensa proporcional.
 *
 * - Cada hora de meta concluída rende +100 milhas bônus e +$15 para souvenirs.
 * - No Plus, o bônus vale em dobro (2×), igual ao rendimento dos voos.
 * - O bônus só pode ser resgatado uma vez por dia local (`chaveDoDia`).
 */

import type { MetaDiariaH } from '@/domain/onboarding/plano';
import type { Classe } from '@/domain/sessao/duracao';
import { MULTIPLICADOR_PLUS } from '@/domain/sessao/rendimentos';

export const MILHAS_BONUS_POR_HORA = 100;
export const DOLARES_BONUS_POR_HORA = 15;

export type RecompensaDaMeta = {
  metaH: number;
  milhas: number;
  dolares: number;
};

/** Chave do dia local no formato YYYY-MM-DD (usada como chave única de resgate). */
export function chaveDoDia(agoraMs: number): string {
  const d = new Date(agoraMs);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A preferência se repete. Só o dia em que houve a edição pode ter outra meta. */
export type PreferenciaDeMeta = {
  metaDiariaH: MetaDiariaH | null;
  metaPreservada: { dia: string; horas: MetaDiariaH } | null;
};

export function metaVigente(preferencia: PreferenciaDeMeta, dia: string) {
  return preferencia.metaPreservada?.dia === dia ? preferencia.metaPreservada.horas : preferencia.metaDiariaH;
}

export function alterarMeta(nova: MetaDiariaH, dia: string, atual: MetaDiariaH | null, jaFocou: boolean): PreferenciaDeMeta {
  return {
    metaDiariaH: nova,
    metaPreservada: jaFocou && atual !== null && atual !== nova ? { dia, horas: atual } : null,
  };
}

/** Multiplicador do bônus da meta: 2× no Plus, 1× na Econômica. */
export function multiplicadorDaMeta(classe: Classe): 1 | 2 {
  return classe === 'primeira' ? MULTIPLICADOR_PLUS : 1;
}

/** Recompensa proporcional à meta diária escolhida (em horas), já com o multiplicador da classe. */
export function recompensaDaMeta(metaH: number, classe: Classe = 'economica'): RecompensaDaMeta {
  const horas = Math.max(1, Math.round(metaH));
  const multiplicador = multiplicadorDaMeta(classe);
  return {
    metaH: horas,
    milhas: horas * MILHAS_BONUS_POR_HORA * multiplicador,
    dolares: horas * DOLARES_BONUS_POR_HORA * multiplicador,
  };
}

/** Verdadeiro quando os minutos focados hoje atingem ou passam a meta diária. */
export function metaDiariaAlcancada(minutosHoje: number, metaH: number): boolean {
  if (metaH <= 0) return false;
  return minutosHoje >= metaH * 60;
}

