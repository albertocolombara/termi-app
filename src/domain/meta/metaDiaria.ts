/**
 * Regras puras da meta diária e da recompensa proporcional.
 *
 * - Cada hora de meta concluída rende +100 milhas bônus e +$15 para souvenirs.
 * - O bônus só pode ser resgatado uma vez por dia local (`chaveDoDia`).
 */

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

/** Recompensa proporcional à meta diária escolhida (em horas). */
export function recompensaDaMeta(metaH: number): RecompensaDaMeta {
  const horas = Math.max(1, Math.round(metaH));
  return {
    metaH: horas,
    milhas: horas * MILHAS_BONUS_POR_HORA,
    dolares: horas * DOLARES_BONUS_POR_HORA,
  };
}

/** Verdadeiro quando os minutos focados hoje atingem ou passam a meta diária. */
export function metaDiariaAlcancada(minutosHoje: number, metaH: number): boolean {
  if (metaH <= 0) return false;
  return minutosHoje >= metaH * 60;
}

