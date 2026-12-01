import * as Localization from 'expo-localization';
import { Storage } from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { en } from './en';
import { ptBR } from './pt-BR';

export type Idioma = 'pt-BR' | 'en';
export type PreferenciaDeIdioma = 'auto' | Idioma;

type Dicionario = typeof ptBR;
type Folhas<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Folhas<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Chave de texto, ex.: 'avisos.pousoTitulo'. */
export type ChaveDeTexto = Folhas<Dicionario>;

const DICIONARIOS: Record<Idioma, unknown> = { 'pt-BR': ptBR, en };
const CHAVE = 'preferencias.idioma';

/** Detecta o idioma do aparelho: português usa pt-BR; demais idiomas usam inglês nativo. */
export function idiomaDoAparelho(): Idioma {
  if (typeof process !== 'undefined' && process.env?.JEST_WORKER_ID) return 'pt-BR';
  try {
    const codigo = Localization.getLocales?.()[0]?.languageCode?.toLowerCase();
    if (!codigo) return 'pt-BR';
    return codigo.startsWith('pt') ? 'pt-BR' : 'en';
  } catch {
    return 'pt-BR';
  }
}

function resolver(preferencia: PreferenciaDeIdioma): Idioma {
  return preferencia === 'auto' ? idiomaDoAparelho() : preferencia;
}

function preferenciaSalva(): PreferenciaDeIdioma {
  try {
    const salvo = Storage.getItemSync(CHAVE);
    if (salvo === 'pt-BR' || salvo === 'en' || salvo === 'auto') return salvo;
  } catch {
    // sem persistência (ex.: testes): usa automático
  }
  return 'auto';
}

const inicial = preferenciaSalva();

export const useIdioma = create<{
  preferencia: PreferenciaDeIdioma;
  idioma: Idioma;
  escolher: (preferencia: PreferenciaDeIdioma) => void;
}>((set) => ({
  preferencia: inicial,
  idioma: resolver(inicial),
  escolher: (preferencia) => {
    try {
      Storage.setItemSync(CHAVE, preferencia);
    } catch {
      // sem persistência: vale só enquanto o app está aberto
    }
    set({ preferencia, idioma: resolver(preferencia) });
  },
}));

/** Locale BCP-47 ativo para formatação de números e datas (`pt-BR` ou `en-US`). */
export function locale(): 'pt-BR' | 'en-US' {
  return useIdioma.getState().idioma === 'en' ? 'en-US' : 'pt-BR';
}

/**
 * Texto da interface no idioma ativo. Variáveis entre chaves: t('avisos.pousoCorpo', { min: 25 }).
 */
export function t(chave: ChaveDeTexto, vars?: Record<string, string | number>): string {
  const atual = DICIONARIOS[useIdioma.getState().idioma] ?? ptBR;
  const texto = chave.split('.').reduce<unknown>((no, parte) => (no as Record<string, unknown> | undefined)?.[parte], atual);
  if (typeof texto !== 'string') return chave;
  return vars ? texto.replace(/\{(\w+)\}/g, (_, nome) => String(vars[nome] ?? `{${nome}}`)) : texto;
}
