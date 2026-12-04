/**
 * Sessões de voo no SQLite (ARCHITECTURE §5). Só acrescenta: nada de DELETE (CLAUDE.md §6.6).
 * A sessão, o motivo da viagem e as tarefas são gravados numa única transação (CLAUDE.md §6.5).
 */
import { normalizarMotivo, type Categoria, type MotivoDaViagem } from '@/domain/sessao/motivo';
import type { Rendimentos } from '@/domain/sessao/rendimentos';
import { agendaDePausas, agendaDoCiclo, type PausaPlanejada, type IntervaloServicoDeBordo } from '@/domain/sessao/pausas';
import { milhasVoadas } from '@/domain/voos/projecao';
import type { Voo } from '@/domain/voos/tipos';

type Valor = string | number | null;

/** O pedaço da API do expo-sqlite que usamos (permite testar sem o módulo nativo). */
export type BancoDeSessoes = {
  withExclusiveTransactionAsync(
    tarefa: (txn: { runAsync(sql: string, ...params: Valor[]): Promise<{ changes: number }> }) => Promise<void>,
  ): Promise<void>;
  getFirstAsync<T>(sql: string, ...params: Valor[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: Valor[]): Promise<T[]>;
};

export type NovaSessao = {
  voo: Voo;
  embarcouEm: number;
  /** Fim do tempo do usuário (RN-09): o pouso previsto do voo no embarque. */
  pousoPrevistoEm: number;
  pausas?: PausaPlanejada[];
  intervaloServico: IntervaloServicoDeBordo;
  motivo: MotivoDaViagem;
  vooDeOntem: boolean;
  comGlobo?: boolean;
};

export type SessaoGravada = {
  comGlobo?: boolean;
  pausas: PausaPlanejada[];
  id: string;
  voo: Voo;
  tempoEscolhidoMin: number;
  embarcouEm: number;
  pousoPrevistoEm: number;
  intervaloServico: IntervaloServicoDeBordo;
};

/** Id local, único no aparelho (a sincronização, quando existir, usa o próprio id). */
export const novoId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export class SessaoJaEmAndamento extends Error {}

export async function criarSessao(db: BancoDeSessoes, s: NovaSessao, id = novoId()): Promise<string> {
  const tempoMin = Math.round((s.pousoPrevistoEm - s.embarcouEm) / 60_000);
  const motivo = normalizarMotivo(s.motivo);
  await db.withExclusiveTransactionAsync(async (txn) => {
    const insercao = await txn.runAsync(
      `INSERT INTO sessoes (id, voo_json, tempo_escolhido_min, embarcou_em, pouso_previsto_em, voo_de_ontem, intervalo_servico, pausas_json, com_globo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (resultado) WHERE resultado = 'em_voo' AND aguarda_retomada = 0 DO NOTHING`,
      id,
      JSON.stringify(s.voo),
      tempoMin,
      s.embarcouEm,
      s.pousoPrevistoEm,
      s.vooDeOntem ? 1 : 0,
      String(s.intervaloServico),
      JSON.stringify(s.pausas ?? agendaDePausas(tempoMin, s.intervaloServico)),
      s.comGlobo ? 1 : 0,
    );
    if (!insercao.changes) throw new SessaoJaEmAndamento('Já existe um voo em andamento');
    if (motivo.categoria || motivo.foco) {
      await txn.runAsync('INSERT INTO motivos_da_viagem (sessao_id, categoria, foco) VALUES (?, ?, ?)', id, motivo.categoria, motivo.foco || null);
    }
    for (const [ordem, tarefa] of motivo.tarefas.entries()) {
      await txn.runAsync(
        'INSERT INTO tarefas (id, sessao_id, texto, feita, ordem) VALUES (?, ?, ?, ?, ?)',
        `${id}-t${ordem}`,
        id,
        tarefa.texto,
        tarefa.feita ? 1 : 0,
        ordem,
      );
    }
  });
  return id;
}

type LinhaDaSessao = {
  com_globo: number;
  id: string;
  voo_json: string;
  tempo_escolhido_min: number;
  embarcou_em: number;
  pouso_previsto_em: number;
  intervalo_servico: string;
  pausas_json: string | null;
};

/** A sessão que ainda não encerrou, se houver (o app pode ter sido fechado no meio do voo). */
export async function sessaoEmAndamento(db: BancoDeSessoes): Promise<SessaoGravada | null> {
  const l = await db.getFirstAsync<LinhaDaSessao>(
    "SELECT id, voo_json, tempo_escolhido_min, embarcou_em, pouso_previsto_em, intervalo_servico, pausas_json, com_globo FROM sessoes WHERE resultado = 'em_voo' AND aguarda_retomada = 0",
  );
  return l ? daLinha(l) : null;
}

export function pausasDaLinha(l: Pick<LinhaDaSessao, 'pausas_json' | 'tempo_escolhido_min' | 'intervalo_servico'>): PausaPlanejada[] {
  if (l.pausas_json != null) return JSON.parse(l.pausas_json) as PausaPlanejada[];
  const intervalo = l.intervalo_servico === '50' ? 50 : l.intervalo_servico === '25' ? 25 : 'desligado';
  return agendaDoCiclo(l.tempo_escolhido_min, intervalo);
}

export async function salvarPausasDoVoo(db: BancoDeSessoes, sessao: SessaoGravada, pausas: PausaPlanejada[], validoAte: number) {
  await db.withExclusiveTransactionAsync(async (txn) => {
    const agora = Date.now();
    if (agora >= validoAte) throw new Error('A agenda mudou durante a edição');
    const r = await txn.runAsync(
      `UPDATE sessoes SET pausas_json = ? WHERE id = ? AND resultado = 'em_voo' AND pouso_previsto_em > ?
       AND (pausas_json IS NULL OR pausas_json = ?)`,
      JSON.stringify(pausas), sessao.id, agora, JSON.stringify(sessao.pausas),
    );
    if (!r.changes) throw new Error('Sessão ou agenda desatualizada');
  });
}

function daLinha(l: LinhaDaSessao): SessaoGravada {
  return {
    id: l.id,
    comGlobo: l.com_globo === 1,
    voo: JSON.parse(l.voo_json) as Voo,
    pausas: pausasDaLinha(l),
    tempoEscolhidoMin: l.tempo_escolhido_min,
    embarcouEm: l.embarcou_em,
    pousoPrevistoEm: l.pouso_previsto_em,
    intervaloServico: l.intervalo_servico === 'desligado' ? 'desligado' : (Number(l.intervalo_servico) as 25 | 50),
  };
}

export type Encerramento = {
  sessaoId: string;
  tipo: 'pouso' | 'pousar-antes';
  encerrouEm: number;
  rendimentos: Rendimentos;
  voo: Voo;
};

/**
 * Embarque cancelado depois de a sessão já estar gravada (voltar ou cancelar enquanto a janela era
 * preparada): marca como `cancelado`, sem crédito nenhum, e ela some do diário, das estatísticas e do
 * globo (que só leem `pousou`/`pousou_antes`). Só toca numa sessão ainda em voo, então nunca desfaz um
 * pouso. Não é `DELETE`: o registro fica, só não conta (CLAUDE.md §6.6).
 */
export async function cancelarEmbarque(db: BancoDeSessoes, id: string, quando: number): Promise<boolean> {
  let cancelou = false;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const r = await txn.runAsync(
      "UPDATE sessoes SET resultado = 'cancelado', encerrou_em = ?, minutos_foco = 0, milhas = 0 WHERE id = ? AND resultado = 'em_voo'",
      quando,
      id,
    );
    cancelou = r.changes > 0;
  });
  return cancelou;
}

/**
 * Encerra a sessão e credita o que ela rendeu, numa única transação (CLAUDE.md §6.5):
 * resultado na sessão, lançamento de saldo e, no pouso, o carimbo.
 * Só encerra uma sessão que ainda está em voo: chamar duas vezes não credita duas vezes.
 * Devolve `false` se a sessão já estava encerrada.
 */
export async function encerrarSessao(db: BancoDeSessoes, e: Encerramento): Promise<boolean> {
  let encerrou = false;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const r = await txn.runAsync(
      "UPDATE sessoes SET encerrou_em = ?, resultado = ?, minutos_foco = ?, milhas = ?, milhas_voadas = ?, multiplicador = ? WHERE id = ? AND resultado = 'em_voo'",
      e.encerrouEm,
      e.tipo === 'pouso' ? 'pousou' : 'pousou_antes',
      e.rendimentos.minutos,
      e.rendimentos.milhas,
      e.rendimentos.milhasReais,
      e.rendimentos.multiplicador,
      e.sessaoId,
    );
    if (r.changes !== 1) return;
    encerrou = true;
    if (e.rendimentos.dolares > 0) {
      await txn.runAsync(
        "INSERT INTO lancamentos (id, tipo, valor, sessao_id, criado_em) VALUES (?, 'credito_voo', ?, ?, ?)",
        `${e.sessaoId}-credito`,
        e.rendimentos.dolares,
        e.sessaoId,
        e.encerrouEm,
      );
    }
    if (e.rendimentos.carimbo) {
      await txn.runAsync(
        'INSERT INTO carimbos (id, sessao_id, aeroporto, cidade, pais, data) VALUES (?, ?, ?, ?, ?, ?)',
        `${e.sessaoId}-carimbo`,
        e.sessaoId,
        e.voo.destino.iata ?? e.voo.destino.icao,
        e.voo.destino.cidade,
        e.voo.destino.pais,
        e.encerrouEm,
      );
    }
  });
  return encerrou;
}

export type SessaoEncerrada = SessaoGravada & {
  resultado: 'pousou' | 'pousou_antes';
  encerrouEm: number;
  minutosFoco: number;
  milhasVoadas: number;
  multiplicador: Rendimentos['multiplicador'];
  milhas: number;
  dolares: number;
  motivo: MotivoDaViagem;
};

/** Antes da versão 3, o crédito por minuto permite recuperar o multiplicador do voo. */
export function distanciaDaSessao(l: {
  minutos_foco: number | null; milhas: number | null; dolares: number | null; multiplicador: 1 | 2 | null;
  milhas_voadas: number | null; embarcou_em: number; encerrou_em: number;
}, voo: Voo) {
  const milhas = l.milhas ?? 0;
  let multiplicador = l.multiplicador;
  if (multiplicador == null) {
    const minutos = l.minutos_foco ?? 0;
    const base = minutos > 0 ? minutos : milhasVoadas(voo, l.embarcou_em, l.encerrou_em);
    const credito = minutos > 0 ? l.dolares : milhas;
    multiplicador = base > 0 && credito === base * 2 ? 2 : 1;
  }
  return { multiplicador, milhasVoadas: l.milhas_voadas ?? Math.round(milhas / multiplicador) };
}

/** Sessão encerrada com o que rendeu e o motivo da viagem (tela de pouso e, depois, o diário). */
export async function sessaoEncerrada(db: BancoDeSessoes, id: string): Promise<SessaoEncerrada | null> {
  const l = await db.getFirstAsync<
    LinhaDaSessao & { resultado: string; encerrou_em: number; minutos_foco: number; milhas: number; milhas_voadas: number | null; multiplicador: 1 | 2 | null; categoria: string | null; foco: string | null; dolares: number | null }
  >(
    `SELECT s.id, s.voo_json, s.tempo_escolhido_min, s.embarcou_em, s.pouso_previsto_em, s.intervalo_servico, s.pausas_json, s.com_globo,
            s.resultado, s.encerrou_em, s.minutos_foco, s.milhas, s.milhas_voadas, s.multiplicador, m.categoria, m.foco,
            (SELECT SUM(valor) FROM lancamentos WHERE sessao_id = s.id AND tipo = 'credito_voo') AS dolares
       FROM sessoes s LEFT JOIN motivos_da_viagem m ON m.sessao_id = s.id
      WHERE s.id = ? AND s.resultado IN ('pousou', 'pousou_antes')`,
    id,
  );
  if (!l) return null;
  const tarefas = await db.getAllAsync<{ texto: string; feita: number }>(
    "SELECT texto, feita FROM tarefas WHERE sessao_id = ? AND texto <> '' ORDER BY ordem",
    id,
  );
  const dolares = l.dolares ?? 0;
  const sessao = daLinha(l);
  return {
    ...sessao,
    ...distanciaDaSessao(l, sessao.voo),
    resultado: l.resultado as 'pousou' | 'pousou_antes',
    encerrouEm: l.encerrou_em,
    minutosFoco: l.minutos_foco,
    milhas: l.milhas,
    dolares,
    motivo: { categoria: (l.categoria as Categoria | null) ?? null, foco: l.foco ?? '', tarefas: tarefas.map((t) => ({ texto: t.texto, feita: t.feita === 1 })) },
  };
}

/** Motivo da viagem de uma sessão (para editar em voo, Figma v3 04B). Tarefas vazias foram retiradas. */
export async function motivoDaSessao(db: BancoDeSessoes, id: string): Promise<MotivoDaViagem> {
  const m = await db.getFirstAsync<{ categoria: string | null; foco: string | null }>('SELECT categoria, foco FROM motivos_da_viagem WHERE sessao_id = ?', id);
  const tarefas = await db.getAllAsync<{ texto: string; feita: number }>(
    "SELECT texto, feita FROM tarefas WHERE sessao_id = ? AND texto <> '' ORDER BY ordem",
    id,
  );
  return {
    categoria: (m?.categoria as Categoria | null) ?? null,
    foco: m?.foco ?? '',
    tarefas: tarefas.map((x) => ({ texto: x.texto, feita: x.feita === 1 })),
  };
}

/**
 * Salva o motivo da viagem editado em voo, numa transação. Sem DELETE (CLAUDE.md §6.6): a categoria e
 * o foco são atualizados; cada tarefa ocupa a sua posição (`ordem`) e, se a lista encolheu, as posições
 * que sobraram ficam com o texto vazio (e somem da leitura).
 */
export async function salvarMotivoDaSessao(db: BancoDeSessoes, id: string, m: MotivoDaViagem): Promise<void> {
  const motivo = normalizarMotivo(m);
  const existentes = await db.getAllAsync<{ ordem: number }>('SELECT ordem FROM tarefas WHERE sessao_id = ?', id);
  const ordens = new Set(existentes.map((x) => x.ordem));
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(
      `INSERT INTO motivos_da_viagem (sessao_id, categoria, foco) VALUES (?, ?, ?)
       ON CONFLICT (sessao_id) DO UPDATE SET categoria = excluded.categoria, foco = excluded.foco`,
      id,
      motivo.categoria,
      motivo.foco || null,
    );
    for (const [ordem, tarefa] of motivo.tarefas.entries()) {
      if (ordens.has(ordem)) {
        await txn.runAsync('UPDATE tarefas SET texto = ?, feita = ? WHERE sessao_id = ? AND ordem = ?', tarefa.texto, tarefa.feita ? 1 : 0, id, ordem);
      } else {
        await txn.runAsync(
          'INSERT INTO tarefas (id, sessao_id, texto, feita, ordem) VALUES (?, ?, ?, ?, ?)',
          `${id}-t${ordem}`,
          id,
          tarefa.texto,
          tarefa.feita ? 1 : 0,
          ordem,
        );
      }
    }
    for (const ordem of ordens) {
      if (ordem >= motivo.tarefas.length) {
        await txn.runAsync("UPDATE tarefas SET texto = '', feita = 0 WHERE sessao_id = ? AND ordem = ?", id, ordem);
      }
    }
  });
}
