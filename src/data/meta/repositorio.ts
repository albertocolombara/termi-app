/**
 * Persistência dos resgates da meta diária (SQLite).
 *
 * `dia` (YYYY-MM-DD) é PRIMARY KEY: `INSERT OR IGNORE` garante no banco que o bônus
 * nunca é creditado mais de uma vez no mesmo dia, mesmo com toques repetidos ou reabertura.
 */

type Valor = string | number | null;

type Leitura = {
  getFirstAsync<T>(sql: string, ...params: Valor[]): Promise<T | null>;
};

export type BancoDaMeta = Leitura & {
  withExclusiveTransactionAsync(
    tarefa: (txn: Leitura & { runAsync(sql: string, ...params: Valor[]): Promise<{ changes: number }> }) => Promise<void>,
  ): Promise<void>;
};

export type ResgateMetaDiaria = {
  dia: string;
  metaH: number;
  milhas: number;
  dolares: number;
  resgatadoEm: number;
};

type Linha = {
  dia: string;
  meta_h: number;
  milhas: number;
  dolares: number;
  resgatado_em: number;
};

/** Consulta se o usuário já resgatou o bônus da meta neste dia. */
export async function resgateDoDia(db: Leitura, dia: string): Promise<ResgateMetaDiaria | null> {
  const r = await db.getFirstAsync<Linha>(
    'SELECT dia, meta_h, milhas, dolares, resgatado_em FROM resgates_meta_diaria WHERE dia = ?',
    dia,
  );
  if (!r) return null;
  return {
    dia: r.dia,
    metaH: r.meta_h,
    milhas: r.milhas,
    dolares: r.dolares,
    resgatadoEm: r.resgatado_em,
  };
}

export type PedidoDeResgate = {
  dia: string;
  metaH: number;
  milhas: number;
  dolares: number;
  quando: number;
};

/**
 * Grava o resgate do dia uma única vez.
 * Devolve `true` se o bônus foi creditado agora; `false` se já havia sido resgatado hoje.
 */
export async function resgatarMetaDiaria(db: BancoDaMeta, p: PedidoDeResgate): Promise<boolean> {
  let creditou = false;
  await db.withExclusiveTransactionAsync(async (txn) => {
    const res = await txn.runAsync(
      'INSERT OR IGNORE INTO resgates_meta_diaria (dia, meta_h, milhas, dolares, resgatado_em) VALUES (?, ?, ?, ?, ?)',
      p.dia,
      p.metaH,
      p.milhas,
      p.dolares,
      p.quando,
    );
    creditou = res.changes > 0;
  });
  return creditou;
}

