import { resgateDoDia, resgatarMetaDiaria, type BancoDaMeta } from '../repositorio';

function bancoEmMemoria() {
  const registros = new Map<string, { dia: string; meta_h: number; milhas: number; dolares: number; resgatado_em: number }>();
  const db: BancoDaMeta = {
    getFirstAsync: async <T,>(_sql: string, ...params: (string | number | null)[]) => {
      const dia = String(params[0]);
      return (registros.get(dia) ?? null) as T | null;
    },
    withExclusiveTransactionAsync: async (tarefa) => {
      await tarefa({
        getFirstAsync: db.getFirstAsync,
        runAsync: async (_sql, ...params) => {
          const [dia, meta_h, milhas, dolares, resgatado_em] = params as [string, number, number, number, number];
          if (registros.has(dia)) return { changes: 0 };
          registros.set(dia, { dia, meta_h, milhas, dolares, resgatado_em });
          return { changes: 1 };
        },
      });
    },
  };
  return db;
}

describe('repositório de resgates da meta diária', () => {
  it('credita o bônus apenas uma vez por dia e ignora tentativas repetidas', async () => {
    const db = bancoEmMemoria();
    expect(await resgateDoDia(db, '2026-11-28')).toBeNull();

    const primeiro = await resgatarMetaDiaria(db, { dia: '2026-11-28', metaH: 2, milhas: 200, dolares: 30, quando: 1000 });
    expect(primeiro).toBe(true);

    const segundo = await resgatarMetaDiaria(db, { dia: '2026-11-28', metaH: 2, milhas: 200, dolares: 30, quando: 2000 });
    expect(segundo).toBe(false);

    expect(await resgateDoDia(db, '2026-11-28')).toEqual({
      dia: '2026-11-28',
      metaH: 2,
      milhas: 200,
      dolares: 30,
      resgatadoEm: 1000,
    });
  });

  it('permite resgatar novamente em um novo dia', async () => {
    const db = bancoEmMemoria();
    expect(await resgatarMetaDiaria(db, { dia: '2026-11-28', metaH: 2, milhas: 200, dolares: 30, quando: 1000 })).toBe(true);
    expect(await resgatarMetaDiaria(db, { dia: '2026-11-29', metaH: 2, milhas: 200, dolares: 30, quando: 2000 })).toBe(true);
  });
});

