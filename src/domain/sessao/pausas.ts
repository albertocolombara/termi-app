/**
 * Agenda do serviço de bordo (pausa do Pomodoro). PRD: RN-05, RN-06, RN-07; UC-05.
 *
 * - Intervalos: a cada 25 min (padrão), a cada 50 min ou desligado.
 * - Pausa de no máximo 5 min, em qualquer intervalo.
 * - Quando o ciclo habitual não cabe, o voo começa com uma pausa de 3 min no meio.
 * - A xícara permite distribuir as pausas futuras entre blocos de foco.
 * - O voo segue no horário: as pausas não mudam o pouso nem descontam minutos.
 */

export type IntervaloServicoDeBordo = 25 | 50 | 'desligado';

export const INTERVALO_PADRAO: IntervaloServicoDeBordo = 25;
export const PAUSA_MAXIMA_MIN = 5;
export type DuracaoDaPausa = 3 | 5;
export const FOLGA_MINIMA_DEPOIS_DA_PAUSA_MIN = 10;

/** Pausa em minutos desde o embarque. */
export type PausaPlanejada = { inicioMin: number; fimMin: number };

/** Também reconstrói exatamente a agenda dos voos anteriores à personalização. */
export function agendaDoCiclo(duracaoMin: number, intervalo: IntervaloServicoDeBordo): PausaPlanejada[] {
  if (intervalo === 'desligado') return [];

  const pausas: PausaPlanejada[] = [];
  // Ciclo = foco + pausa (25 + 5 = 30 min; 50 + 5 = 55 min).
  for (let inicio = intervalo; ; inicio += intervalo + PAUSA_MAXIMA_MIN) {
    const fim = inicio + PAUSA_MAXIMA_MIN;
    if (fim + FOLGA_MINIMA_DEPOIS_DA_PAUSA_MIN > duracaoMin) break;
    pausas.push({ inicioMin: inicio, fimMin: fim });
  }
  return pausas;
}

export function maximoDePausas(total: number, aPartirDe: number, duracao: DuracaoDaPausa): number {
  const focoMinimo = Math.min(10, Math.max(1, Math.floor(total / 4)));
  return Math.max(0, Math.floor((total - aPartirDe - focoMinimo) / (duracao + focoMinimo)));
}

export function agendaDePausas(total: number, intervalo: IntervaloServicoDeBordo): PausaPlanejada[] {
  const ciclo = agendaDoCiclo(total, intervalo);
  if (intervalo === 'desligado' || ciclo.length || !maximoDePausas(total, 0, 3)) return ciclo;
  const inicioMin = Math.floor((total - 3) / 2);
  return [{ inicioMin, fimMin: inicioMin + 3 }];
}

/** Preservar o prefixo mantém inclusive os índices dos avisos e dos retornos antecipados. */
export function janelaParaAjuste(pausas: PausaPlanejada[], decorrido: number) {
  const iniciadas = pausas.filter((p) => p.inicioMin <= decorrido);
  const aPartirDe = Math.max(Math.floor(decorrido), iniciadas.at(-1)?.fimMin ?? 0);
  return { iniciadas, aPartirDe, futuras: pausas.slice(iniciadas.length) };
}

export function ajustarPausas(total: number, pausas: PausaPlanejada[], decorrido: number, quantidade: number, duracao: DuracaoDaPausa): PausaPlanejada[] | null {
  const { iniciadas, aPartirDe, futuras } = janelaParaAjuste(pausas, decorrido);
  if (quantidade === futuras.length && futuras.every((p) => p.fimMin - p.inicioMin === duracao)) return pausas;
  if (!Number.isInteger(quantidade) || quantidade < 0 || quantidade > maximoDePausas(total, aPartirDe, duracao)) return null;
  const minutosDeFoco = total - aPartirDe - quantidade * duracao;
  const novas = Array.from({ length: quantidade }, (_, i) => {
    const inicioMin = aPartirDe + Math.floor(minutosDeFoco * (i + 1) / (quantidade + 1)) + i * duracao;
    return { inicioMin, fimMin: inicioMin + duracao };
  });
  return [...iniciadas, ...novas];
}

/** Converte a agenda em horários absolutos (ms), a partir do embarque. */
export function horariosDasPausas(embarcouEm: number, pausas: PausaPlanejada[]) {
  return pausas.map((p) => ({ inicio: embarcouEm + p.inicioMin * 60_000, fim: embarcouEm + p.fimMin * 60_000 }));
}
