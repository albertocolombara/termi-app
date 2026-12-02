/**
 * Só em builds de teste: "Janela leve", para comparar memória e nitidez no mesmo app (Alberto,
 * 02/12/2026). Paisagem de perto em 1536 px (em vez de 2048), média e longe em 768 (em vez de
 * 1024) e sem as versões reduzidas (mipmaps) das texturas. Vale ao abrir a janela de novo.
 */
import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';

const CHAVE = 'teste-janela-leve';

export const useTesteDaJanela = create<{ leve: boolean; mudar: (leve: boolean) => void }>((set) => ({
  leve: (() => {
    try {
      return Storage.getItemSync(CHAVE) === '1';
    } catch {
      return false;
    }
  })(),
  mudar: (leve) => {
    set({ leve });
    try {
      Storage.setItemSync(CHAVE, leve ? '1' : '0');
    } catch {
      // vale só enquanto o app está aberto
    }
  },
}));

export const ATLAS_PX_LEVE = { near: 1536, mid: 768, imp: 768 } as const;
