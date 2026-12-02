/**
 * Último tempo de foco escolhido no dial. O dial abre nele; sem escolha ainda, abre no mínimo
 * (15 min). Decidido pelo Alberto em 02/12/2026 (antes abria em 25 ou 50 min).
 */
import { Storage } from 'expo-sqlite/kv-store';

import { DURACAO_MINIMA_MIN } from '@/domain/sessao/duracao';

const CHAVE = 'ultimo-tempo-de-foco';

export function ultimoTempoDeFoco(): number {
  try {
    const n = Number(Storage.getItemSync(CHAVE));
    return Number.isFinite(n) && n >= DURACAO_MINIMA_MIN ? n : DURACAO_MINIMA_MIN;
  } catch {
    return DURACAO_MINIMA_MIN;
  }
}

export function guardarUltimoTempoDeFoco(min: number) {
  try {
    Storage.setItemSync(CHAVE, String(min));
  } catch {
    // vale só enquanto o app está aberto
  }
}
