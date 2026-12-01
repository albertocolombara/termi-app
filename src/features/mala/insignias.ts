/**
 * Metadados visuais das 7 insígnias de status de viajante exibidas em Sua mala (M1c e M1d).
 * A lista de níveis e milhas vem sempre de `domain/status/niveis` (RN-15).
 */
import type { NivelId } from '@/domain/status/niveis';
import { t, type ChaveDeTexto } from '@/i18n';

export type MetaInsignia = {
  /** Nome curto exibido na grade (ex.: "Cobre"). */
  material: string;
  /** Descrição do material na vitrine M1d (ex.: "Cobre lapidado"). */
  materialDetalhe: string;
  /** Nome curto para caber em 3 colunas sem truncar. */
  nomeCurto?: string;
  /** Cor de luz ambiente sutil atrás da gema 3D desbloqueada. */
  luz: string;
};

export const INSIGNIAS: Record<NivelId, MetaInsignia> = {
  turista: { material: 'Cobre', materialDetalhe: 'Cobre lapidado', luz: '#E89454' },
  mochileiro: { material: 'Prata', materialDetalhe: 'Prata lapidada', luz: '#C9CFD8' },
  viajante: { material: 'Ouro', materialDetalhe: 'Ouro 18k lapidado', luz: '#F2C24F' },
  explorador: { material: 'Platina', materialDetalhe: 'Platina corte Asscher', luz: '#DCE2EA' },
  desbravador: { material: 'Esmeralda', materialDetalhe: 'Esmeralda corte GIA', luz: '#44CE7A' },
  'cidadao-do-mundo': { material: 'Rubi', materialDetalhe: 'Rubi corte Marquise', nomeCurto: 'Cidadão', luz: '#E6455E' },
  nomade: { material: 'Diamante', materialDetalhe: 'Diamante lapidação brilhante', luz: '#D8E4FF' },
};

/** Nome localizado do status de viajante no idioma ativo. */
export function nomeDoNivel(id: NivelId): string {
  return t(`niveis.${id}.nome` as ChaveDeTexto);
}

/** Metadados localizados da insígnia (material, detalhe, nome curto e luz ambiente). */
export function insigniaDoNivel(id: NivelId): MetaInsignia {
  return {
    luz: INSIGNIAS[id].luz,
    material: t(`niveis.${id}.material` as ChaveDeTexto),
    materialDetalhe: t(`niveis.${id}.materialDetalhe` as ChaveDeTexto),
    nomeCurto: t(`niveis.${id}.nomeCurto` as ChaveDeTexto),
  };
}

