/**
 * O que cada fim de voo rende. PRD: RN-03, RN-08, RN-09, RN-09a, RN-10, RN-13.
 *
 * - Pouso completo: minutos do voo inteiro (pausas incluídas), mais os de "Continuar até o pouso";
 *   milhas da distância real voada; carimbo; $1 por minuto; loja do destino.
 * - Pousou antes: minutos até ali, milhas do trecho voado, $1 por minuto voado; sem carimbo nem loja.
 * - Plus (`primeira`): multiplicador 2× em milhas e moedas ($) sobre o rendimento base, preservando
 *   `milhasReais` para exibir a distância real voada no cartão de pouso.
 * - Nunca negativo e nunca tira nada: minutos são inteiros arredondados para baixo.
 */
import type { Classe } from './duracao';

export const DOLARES_POR_MINUTO = 1;
export const MULTIPLICADOR_PLUS = 2;

export type Rendimentos = {
  minutos: number;
  /** Milhas creditadas (já com multiplicador Plus, se aplicável). */
  milhas: number;
  /** Distância real voada pelo avião, sem multiplicador. */
  milhasReais: number;
  /** Moedas ($) creditadas (já com multiplicador Plus, se aplicável). */
  dolares: number;
  /** 2 no Plus (`primeira`), 1 na econômica. */
  multiplicador: 1 | 2;
  carimbo: boolean;
  lojaDoDestino: boolean;
};

export type FimDoVoo =
  | { tipo: 'pouso'; embarcouEm: number; pousoPrevistoEm: number; encerrouEm: number; milhas: number }
  | { tipo: 'pousar-antes'; embarcouEm: number; encerrouEm: number; milhas: number };

export function rendimentos(fim: FimDoVoo, classe: Classe = 'economica'): Rendimentos {
  const multiplicador: 1 | 2 = classe === 'primeira' ? MULTIPLICADOR_PLUS : 1;
  const milhasReais = Math.max(0, Math.round(fim.milhas));
  const milhas = milhasReais * multiplicador;

  if (fim.tipo === 'pousar-antes') {
    const minutos = Math.max(0, Math.floor((fim.encerrouEm - fim.embarcouEm) / 60_000));
    return {
      minutos,
      milhas,
      milhasReais,
      dolares: minutos * DOLARES_POR_MINUTO * multiplicador,
      multiplicador,
      carimbo: false,
      lojaDoDestino: false,
    };
  }
  // Pouso completo: nunca menos que o tempo escolhido, mesmo se o registro de fim vier antes do horário.
  const fimEfetivo = Math.max(fim.encerrouEm, fim.pousoPrevistoEm);
  const minutos = Math.max(0, Math.floor((fimEfetivo - fim.embarcouEm) / 60_000));
  return {
    minutos,
    milhas,
    milhasReais,
    dolares: minutos * DOLARES_POR_MINUTO * multiplicador,
    multiplicador,
    carimbo: true,
    lojaDoDestino: true,
  };
}
