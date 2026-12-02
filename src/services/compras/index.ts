/**
 * Classe e assinatura do usuário (econômica ou primeira/Plus). Único lugar que decide o direito a
 * recursos premium (CLAUDE.md §6.8). O RevenueCat entra na Fase 4.
 *
 * Enquanto isso, só em builds de desenvolvimento e preview, dá para trocar a classe e o plano para
 * testar (pedido do Alberto em 20/11/2026). Em produção a troca não existe e o estado vem do RevenueCat.
 */
import { Linking } from 'react-native';
import Constants from 'expo-constants';
import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { mostrarFerramentasDev } from '@/config/env';
import { datasDaAssinatura, type DatasDaAssinatura, type Plano } from '@/domain/compras/planos';
import type { Classe } from '@/domain/sessao/duracao';

const CHAVE_CLASSE = 'teste.classe';
const CHAVE_PLANO = 'teste.plano';
const CHAVE_ATIVADO_EM = 'teste.ativadoEm';

function classeSalva(): Classe {
  if (!mostrarFerramentasDev) return 'economica';
  try {
    return Storage.getItemSync(CHAVE_CLASSE) === 'primeira' ? 'primeira' : 'economica';
  } catch {
    return 'economica';
  }
}

function planoSalvo(): Plano {
  if (!mostrarFerramentasDev) return 'anual';
  try {
    const v = Storage.getItemSync(CHAVE_PLANO);
    return v === 'mensal' || v === 'vitalicio' ? v : 'anual';
  } catch {
    return 'anual';
  }
}

function ativadoEmSalvo(): number {
  if (!mostrarFerramentasDev) return Date.now();
  try {
    const n = Number(Storage.getItemSync(CHAVE_ATIVADO_EM));
    return Number.isFinite(n) && n > 0 ? n : Date.now();
  } catch {
    return Date.now();
  }
}

type EstadoCompras = {
  classe: Classe;
  plano: Plano;
  ativadoEm: number;
  trocar: (c: Classe, plano?: Plano) => void;
};

const useClasseDeTeste = create<EstadoCompras>((set, get) => ({
  classe: classeSalva(),
  plano: planoSalvo(),
  ativadoEm: ativadoEmSalvo(),
  trocar: (classe, plano) => {
    if (!mostrarFerramentasDev) return;
    const proximoPlano = plano ?? get().plano;
    const ativadoEm = classe === 'primeira' ? Date.now() : get().ativadoEm;
    try {
      Storage.setItemSync(CHAVE_CLASSE, classe);
      Storage.setItemSync(CHAVE_PLANO, proximoPlano);
      Storage.setItemSync(CHAVE_ATIVADO_EM, String(ativadoEm));
    } catch {
      // sem persistência: vale só nesta sessão do app
    }
    set({ classe, plano: proximoPlano, ativadoEm });
  },
}));

export function useClasse(): Classe {
  return useClasseDeTeste((s) => s.classe);
}

export type AssinaturaAtual = {
  classe: Classe;
  plano: Plano;
  ativadoEm: number;
} & DatasDaAssinatura;

export function useAssinatura(planoForcado?: Plano): AssinaturaAtual {
  const classe = useClasseDeTeste((s) => s.classe);
  const planoSalvoAtual = useClasseDeTeste((s) => s.plano);
  const ativadoEm = useClasseDeTeste((s) => s.ativadoEm);
  const plano = planoForcado ?? planoSalvoAtual;
  return {
    classe,
    plano,
    ativadoEm,
    ...datasDaAssinatura(plano, ativadoEm),
  };
}

/** Só para teste (dev e preview): troca entre econômica e primeira classe (com plano opcional). */
export function useTrocarClasseDeTeste() {
  return useClasseDeTeste((s) => s.trocar);
}

/** Abre a página de assinaturas do Google Play para este app (UC-14). */
export function abrirAssinaturasGooglePlay() {
  const pacote = Constants.expoConfig?.android?.package;
  return Linking.openURL(`https://play.google.com/store/account/subscriptions${pacote ? `?package=${pacote}` : ''}`).catch(() => {});
}
