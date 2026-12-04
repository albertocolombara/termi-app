/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import { MIGRACOES } from '@/data/db/migracoes';
import { voosEncerrados } from '@/data/historico/repositorio';
import { AGORA, voo } from '@/domain/voos/__tests__/fabrica';
import { cancelarEmbarque, criarSessao, encerrarSessao, sessaoEmAndamento, sessaoEncerrada, SessaoJaEmAndamento, type BancoDeSessoes, type NovaSessao } from '../repositorio';

const nova: NovaSessao = { voo: voo(30), embarcouEm: AGORA, pousoPrevistoEm: AGORA + 30 * 60_000,
  intervaloServico: 25, vooDeOntem: false, comGlobo: true,
  motivo: { categoria: 'estudo', foco: 'Ler', tarefas: [{ texto: 'Ler artigo', feita: false }] } };

function abrir(sql: DatabaseSync): BancoDeSessoes {
  return {
    getFirstAsync: async <T,>(s: string, ...args: (number | string | null)[]) => (sql.prepare(s).get(...args) ?? null) as T | null,
    getAllAsync: async <T,>(s: string, ...args: (number | string | null)[]) => sql.prepare(s).all(...args) as T[],
    withExclusiveTransactionAsync: async (f) => {
      sql.exec('BEGIN IMMEDIATE');
      try {
        await f({ runAsync: async (s, ...args) => ({ changes: Number(sql.prepare(s).run(...args).changes) }) });
        sql.exec('COMMIT');
      } catch (e) { sql.exec('ROLLBACK'); throw e; }
    },
  };
}

it('impede o segundo embarque, preserva a sessão e libera a próxima após o encerramento', async () => {
  const sql = new DatabaseSync(':memory:');
  try {
    MIGRACOES.forEach((m) => sql.exec(m.sql));
    const db = abrir(sql);
    await criarSessao(db, nova, 'primeira');
    await expect(criarSessao(db, nova, 'segunda')).rejects.toBeInstanceOf(SessaoJaEmAndamento);
    expect(await sessaoEmAndamento(db)).toMatchObject({ id: 'primeira', comGlobo: true });
    expect(sql.prepare('SELECT sessao_id FROM tarefas').all()).toEqual([{ sessao_id: 'primeira' }]);
    await cancelarEmbarque(db, 'primeira', AGORA);
    await expect(criarSessao(db, nova, 'segunda')).resolves.toBe('segunda');
  } finally { sql.close(); }
});

it('migra voos antigos sem excluir sessões sobrepostas e preserva a distância real do Plus', async () => {
  const sql = new DatabaseSync(':memory:');
  try {
    MIGRACOES.slice(0, 4).forEach((m) => sql.exec(m.sql));
    const inserir = sql.prepare(`INSERT INTO sessoes(id,voo_json,tempo_escolhido_min,embarcou_em,pouso_previsto_em,intervalo_servico)
      VALUES (?, ?, 30, ?, ?, '25')`);
    for (const id of ['um','dois','antigo']) inserir.run(id, JSON.stringify(nova.voo), AGORA, nova.pousoPrevistoEm);
    sql.exec("UPDATE sessoes SET resultado='pousou', minutos_foco=30, milhas=200, encerrou_em=pouso_previsto_em WHERE id='antigo'");
    sql.exec("INSERT INTO lancamentos(id,tipo,valor,sessao_id,criado_em) VALUES('c','credito_voo',60,'antigo',0)");
    MIGRACOES.slice(4).forEach((m) => sql.exec(m.sql));
    const db = abrir(sql);
    expect(sql.prepare("SELECT COUNT(*) AS n FROM sessoes WHERE resultado='em_voo'").get()).toEqual({ n: 2 });
    await expect(criarSessao(db, nova)).rejects.toBeInstanceOf(SessaoJaEmAndamento);
    expect((await sessaoEmAndamento(db))?.id).toBe('dois');
    await cancelarEmbarque(db, 'dois', AGORA);
    expect((await sessaoEmAndamento(db))?.id).toBe('um');
    await expect(criarSessao(db, nova)).rejects.toBeInstanceOf(SessaoJaEmAndamento);
    const [resumo] = await voosEncerrados(db);
    expect(resumo.milhasVoadas).toBe(100);
    expect((await sessaoEncerrada(db,'antigo'))?.milhasVoadas).toBe(resumo.milhasVoadas);
  } finally { sql.close(); }
});

it('credita o pouso de uma sessão vencida uma única vez, mesmo se a cabine reabrir', async () => {
  const sql = new DatabaseSync(':memory:');
  try {
    MIGRACOES.forEach((m) => sql.exec(m.sql));
    const db = abrir(sql);
    await criarSessao(db, nova, 'vencida');
    const fim = { sessaoId: 'vencida', tipo: 'pouso' as const, encerrouEm: nova.pousoPrevistoEm, voo: nova.voo,
      rendimentos: { minutos: 30, milhas: 100, milhasReais: 100, multiplicador: 1 as const,
        dolares: 30, carimbo: true, lojaDoDestino: true } };
    await expect(encerrarSessao(db, fim)).resolves.toBe(true);
    await expect(encerrarSessao(db, fim)).resolves.toBe(false);
    expect(await sessaoEmAndamento(db)).toBeNull();
    expect(sql.prepare('SELECT SUM(valor) AS saldo FROM lancamentos').get()).toEqual({ saldo: 30 });
    expect(sql.prepare('SELECT COUNT(*) AS n FROM carimbos').get()).toEqual({ n: 1 });
  } finally { sql.close(); }
});
