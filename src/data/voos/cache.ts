/**
 * Cliente do cache de voos no R2 (contrato: ARCHITECTURE §9, aprovado em 19/11/2026).
 * O app só lê arquivos estáticos; nunca consulta o provedor de voos (CLAUDE.md §7).
 *
 *   {base}/voos/indice.json            regiões publicadas e a idade de cada uma
 *   {base}/voos/{regiao}.json          voos no ar de uma região
 *   {base}/historico/{regiao}/{HHMM}.json  a mesma região na faixa de 20 min de ontem (RN-12)
 */
import type { Aeroporto, Voo } from '@/domain/voos/tipos';

export const VERSAO_CONTRATO = 1;

type AeroportoJson = { iata: string | null; icao: string | null; nome: string | null; cidade?: string | null; pais?: string | null; lat: number; lon: number };
type VooJson = {
  hex: string;
  callsign: string;
  companhia: string | null;
  companhiaPais: string | null;
  companhiaNome?: string | null;
  aeronave: string | null;
  origem: AeroportoJson;
  destino: AeroportoJson;
  lat: number;
  lon: number;
  altitudePes: number | null;
  velocidadeNos: number | null;
  rumo: number | null;
  distanciaRestanteKm: number;
  pousoPrevistoEm: string;
};
export type RegiaoJson = {
  versao: number;
  regiao: string;
  nome: string;
  coletadoEm: string;
  atribuicao: string;
  voos: VooJson[];
};
export type IndiceJson = {
  versao: number;
  atualizadoEm: string;
  /** `area`: centro e raio consultados no adsb.lol (desde 24/11/2026; índices antigos não têm). */
  regioes: Record<string, { nome: string; coletadoEm: string; voos: number; area?: AreaDaRegiao }>;
};

export type AreaDaRegiao = { lat: number; lon: number; raioKm: number };

export class ErroDoCache extends Error {}

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const coordenadasValidas = (p: { lat: number; lon: number } | null) =>
  !!p && numero(p.lat) && Math.abs(p.lat) <= 90 && numero(p.lon) && Math.abs(p.lon) <= 180;
const texto = (v: unknown): string | null => typeof v === 'string' ? v : null;
const aeroporto = (a: AeroportoJson): Aeroporto => ({
  iata: texto(a.iata),
  icao: texto(a.icao),
  nome: texto(a.nome),
  cidade: texto(a.cidade),
  pais: texto(a.pais),
  lat: a.lat,
  lon: a.lon,
});

/** Converte o JSON de uma região em voos do domínio. Voos com dados quebrados são ignorados, não derrubam a lista. */
export function voosDaRegiao(json: RegiaoJson): Voo[] {
  if (json?.versao !== VERSAO_CONTRATO) throw new ErroDoCache(`versão do contrato não suportada: ${json?.versao}`);
  const coletadoEm = Date.parse(json.coletadoEm);
  if (!Number.isFinite(coletadoEm)) throw new ErroDoCache('coletadoEm inválido');
  const voos: Voo[] = [];
  if (!Array.isArray(json.voos)) throw new ErroDoCache('lista de voos inválida');
  for (const v of json.voos) {
    if (!v || typeof v.hex !== 'string' || !v.hex || typeof v.callsign !== 'string' ||
        !coordenadasValidas(v) || !coordenadasValidas(v.origem) || !coordenadasValidas(v.destino) ||
        !numero(v.distanciaRestanteKm)) continue;
    const pouso = Date.parse(v.pousoPrevistoEm);
    if (!Number.isFinite(pouso)) continue;
    voos.push({
      hex: v.hex,
      callsign: v.callsign,
      companhia: texto(v.companhia),
      companhiaPais: texto(v.companhiaPais),
      companhiaNome: texto(v.companhiaNome),
      aeronave: texto(v.aeronave),
      origem: aeroporto(v.origem),
      destino: aeroporto(v.destino),
      lat: v.lat,
      lon: v.lon,
      altitudePes: numero(v.altitudePes) ? v.altitudePes : null,
      velocidadeNos: numero(v.velocidadeNos) ? v.velocidadeNos : null,
      rumo: numero(v.rumo) ? v.rumo : null,
      distanciaRestanteKm: v.distanciaRestanteKm,
      pousoPrevistoEm: pouso,
      coletadoEm,
      regiao: json.regiao,
    });
  }
  if (json.voos.length && !voos.length) throw new ErroDoCache('região sem registros legíveis');
  return voos;
}

async function json<T>(url: string, sinal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { signal: sinal });
  if (!r.ok) throw new ErroDoCache(`HTTP ${r.status} em ${url}`);
  return (await r.json()) as T;
}

export type Regiao = { id: string; nome: string; coletadoEm: number; voos: number; area: AreaDaRegiao | null };

export async function buscarIndice(base: string, sinal?: AbortSignal): Promise<Regiao[]> {
  const i = await json<IndiceJson>(`${base}/voos/indice.json`, sinal);
  if (i.versao !== VERSAO_CONTRATO) throw new ErroDoCache(`versão do índice não suportada: ${i.versao}`);
  return Object.entries(i.regioes).map(([id, r]) => ({ id, nome: r.nome, coletadoEm: Date.parse(r.coletadoEm), voos: r.voos, area: r.area ?? null }));
}

/** Os voos de uma só região (para acompanhar o avião da sessão). */
export async function buscarRegiao(base: string, regiao: string, sinal?: AbortSignal): Promise<Voo[]> {
  return voosDaRegiao(await json<RegiaoJson>(`${base}/voos/${regiao}.json`, sinal));
}

export type VoosAoVivo = { coletas: number[]; voos: Voo[]; regioes: Regiao[]; atribuicao: string | null };

/** Índice + todas as regiões em paralelo. Uma região que falhar não derruba as outras. */
export async function buscarVoosAoVivo(base: string, sinal?: AbortSignal): Promise<VoosAoVivo> {
  const regioes = await buscarIndice(base, sinal);
  const vivo = await buscarArquivosRegionais(base, regioes, sinal);
  if (regioes.length && !vivo.coletas.length) throw new ErroDoCache('nenhuma região disponível');
  return vivo;
}

export async function buscarArquivosRegionais(base: string, regioes: Regiao[], sinal?: AbortSignal): Promise<VoosAoVivo> {
  const arquivos = await Promise.allSettled(regioes.map((r) => json<RegiaoJson>(`${base}/voos/${r.id}.json`, sinal)));
  const voos: Voo[] = [];
  const coletas: number[] = [];
  let atribuicao: string | null = null;
  for (const a of arquivos) {
    if (a.status !== 'fulfilled') continue;
    try {
      voos.push(...voosDaRegiao(a.value));
      coletas.push(Date.parse(a.value.coletadoEm));
      atribuicao ??= a.value.atribuicao;
    } catch {
      // região com versão desconhecida: ignora e segue com as outras
    }
  }
  sinal?.throwIfAborted();
  return { coletas, voos, regioes, atribuicao };
}

/** Faixa de 20 min do dia em UTC, igual à do coletor: "1540" para 15:47. */
export function faixaDoDia(agora: number): string {
  const d = new Date(agora);
  const min = Math.floor(d.getUTCMinutes() / 20) * 20;
  return String(d.getUTCHours()).padStart(2, '0') + String(min).padStart(2, '0');
}

const DIA = 24 * 60 * 60_000;

/**
 * Voo de ontem (RN-12): os voos da mesma faixa de horário de ontem, com os horários
 * deslocados 24 h para frente, para o resto do app tratar como um voo de agora.
 * Só aceita arquivos coletados entre 23 h e 25 h atrás.
 */
export async function buscarVoosDeOntem(base: string, regioes: string[], agora: number, sinal?: AbortSignal): Promise<Voo[]> {
  const faixa = faixaDoDia(agora);
  const arquivos = await Promise.allSettled(regioes.map((r) => json<RegiaoJson>(`${base}/historico/${r}/${faixa}.json`, sinal)));
  sinal?.throwIfAborted();
  let legiveis = 0;
  const voos: Voo[] = [];
  for (const a of arquivos) {
    if (a.status !== 'fulfilled') continue;
    try {
      const lista = voosDaRegiao(a.value);
      legiveis++;
      const idade = agora - (lista[0]?.coletadoEm ?? Date.parse(a.value.coletadoEm));
      if (idade < 23 * 60 * 60_000 || idade > 25 * 60 * 60_000) continue;
      voos.push(...lista.map((v) => ({ ...v, coletadoEm: v.coletadoEm + DIA, pousoPrevistoEm: v.pousoPrevistoEm + DIA })));
    } catch {
      // arquivo antigo ou quebrado: ignora
    }
  }
  if (arquivos.length && !legiveis) throw new ErroDoCache('histórico indisponível');
  return voos;
}

export type AmostraDoHistorico = { hex: string; lat: number; lon: number; em: number; destinoLat: number; destinoLon: number };

/**
 * Posições de uma região nas últimas `horas` (uma por faixa de 20 min), para montar a trilha real de um voo.
 * Arquivo que falhar é só uma amostra a menos.
 */
// Faixas do histórico já lidas nesta abertura do app (só as amostras do avião procurado).
// Uma faixa de hoje não muda até ser sobrescrita amanhã: na releitura da trilha (a cada 20 min)
// só as faixas novas são baixadas (build-37: antes baixava todas de novo, ~60 a 145 KB cada).
const faixasLidas = new Map<string, AmostraDoHistorico[]>();
const LIMITE_FAIXAS = 200;

export async function buscarAmostrasDoHistorico(
  base: string,
  regiao: string,
  agora: number,
  horas: number,
  sinal?: AbortSignal,
  hex?: string,
): Promise<AmostraDoHistorico[]> {
  const faixas = new Set<string>();
  for (let t = agora; t >= agora - horas * 3_600_000; t -= 20 * 60_000) faixas.add(faixaDoDia(t));
  const chave = (f: string) => `${base}|${regiao}|${hex ?? '*'}|${f}`;
  const faltam = [...faixas].filter((f) => !faixasLidas.has(chave(f)));
  const arquivos = await Promise.allSettled(faltam.map((f) => json<RegiaoJson>(`${base}/historico/${regiao}/${f}.json`, sinal)));
  arquivos.forEach((a, i) => {
    if (a.status !== 'fulfilled') return;
    try {
      const doArquivo: AmostraDoHistorico[] = [];
      for (const v of voosDaRegiao(a.value)) {
        if (hex && v.hex !== hex) continue;
        doArquivo.push({ hex: v.hex, lat: v.lat, lon: v.lon, em: v.coletadoEm, destinoLat: v.destino.lat, destinoLon: v.destino.lon });
      }
      // Arquivo de ontem (a faixa de hoje ainda não foi coletada): usa agora, mas não guarda.
      if (Date.parse(a.value.coletadoEm) > agora - 22 * 3_600_000) {
        faixasLidas.set(chave(faltam[i]), doArquivo);
        if (faixasLidas.size > LIMITE_FAIXAS) faixasLidas.delete(faixasLidas.keys().next().value!);
      } else {
        faixasLidas.set(`${chave(faltam[i])}|ontem`, doArquivo);
      }
    } catch {
      // arquivo antigo ou quebrado: ignora
    }
  });
  const amostras: AmostraDoHistorico[] = [];
  for (const f of faixas) {
    const lidas = faixasLidas.get(chave(f)) ?? faixasLidas.get(`${chave(f)}|ontem`);
    if (lidas) amostras.push(...lidas);
    faixasLidas.delete(`${chave(f)}|ontem`);
  }
  return amostras;
}
