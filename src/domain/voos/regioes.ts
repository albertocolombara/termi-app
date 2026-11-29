/**
 * Filtros de região e de coleção do painel de partidas (UC-02). Agrupam as regiões do coletor
 * (onde o avião está voando agora) em partes do mundo. Região nova do coletor sem grupo
 * aparece só em "Qualquer lugar".
 */
import type { Voo } from './tipos';

export type FiltroDeRegiao =
  | 'qualquer'
  | 'europa'
  | 'america-do-norte'
  | 'america-do-sul'
  | 'asia'
  | 'oriente-medio'
  | 'oceania'
  | 'africa';

const GRUPOS: Record<Exclude<FiltroDeRegiao, 'qualquer'>, string[]> = {
  europa: ['londres-paris', 'frankfurt', 'istambul'],
  'america-do-norte': ['nova-york', 'los-angeles', 'chicago', 'dallas-atlanta'],
  'america-do-sul': ['sao-paulo', 'buenos-aires'],
  asia: ['toquio', 'singapura'],
  'oriente-medio': ['dubai'],
  oceania: ['sydney'],
  africa: ['joanesburgo'],
};

export function filtrarPorRegiao<T extends { voo: Voo }>(lista: T[], filtro: FiltroDeRegiao): T[] {
  if (filtro === 'qualquer') return lista;
  const regioes = GRUPOS[filtro];
  return lista.filter((e) => regioes.includes(e.voo.regiao));
}

/** Filtros que têm pelo menos um voo na lista (mais "Qualquer lugar", sempre). */
export function filtrosDisponiveis<T extends { voo: Voo }>(lista: T[]): FiltroDeRegiao[] {
  const comVoo = (Object.keys(GRUPOS) as Exclude<FiltroDeRegiao, 'qualquer'>[]).filter((f) => filtrarPorRegiao(lista, f).length > 0);
  return ['qualquer', ...comVoo];
}

/**
 * Benefício Plus: filtra voos cujo país de destino possui souvenir no catálogo ativo
 * e ainda não está na mala do usuário.
 */
export function filtrarDestinosFaltantesNaMala<T extends { voo: Voo }>(
  lista: T[],
  paisesNoCatalogo: ReadonlySet<string>,
  paisesNaMala: ReadonlySet<string>,
): T[] {
  return lista.filter((e) => {
    const pais = e.voo.destino.pais?.toUpperCase();
    return !!pais && paisesNoCatalogo.has(pais) && !paisesNaMala.has(pais);
  });
}
