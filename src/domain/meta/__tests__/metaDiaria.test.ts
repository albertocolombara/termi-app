import { alterarMeta, chaveDoDia, metaDiariaAlcancada, metaVigente, multiplicadorDaMeta, recompensaDaMeta } from '../metaDiaria';

describe('metaDiaria', () => {
  it('preserva as 2h e o bônus do dia ao reduzir para 1h após 77 minutos', () => {
    const meta = alterarMeta(1, '2026-12-31', 2, true);
    const hoje = metaVigente(meta, '2026-12-31')!;
    expect(hoje).toBe(2);
    expect(metaDiariaAlcancada(77, hoje)).toBe(false);
    expect(recompensaDaMeta(hoje).milhas).toBe(200);
    expect(metaVigente(meta, '2027-01-01')).toBe(1);
    expect(metaVigente(meta, '2027-01-10')).toBe(1);
  });

  it('aplica imediatamente a primeira meta e alterações antes de registrar foco', () => {
    expect(alterarMeta(1, '2026-12-01', null, true)).toEqual({ metaDiariaH: 1, metaPreservada: null });
    expect(alterarMeta(4, '2026-12-01', 2, false)).toEqual({ metaDiariaH: 4, metaPreservada: null });
  });

  it('permite revisar ou desfazer a escolha para amanhã mantendo a meta de hoje', () => {
    const dia = '2026-12-01';
    const primeira = alterarMeta(1, dia, 2, true);
    const revisada = alterarMeta(6, dia, metaVigente(primeira, dia), true);
    expect(metaVigente(revisada, dia)).toBe(2);
    expect(metaVigente(revisada, '2026-12-02')).toBe(6);
    expect(alterarMeta(2, dia, metaVigente(revisada, dia), true).metaPreservada).toBeNull();
  });

  it('calcula recompensa proporcional de +100 milhas e +$15 por hora', () => {
    expect(recompensaDaMeta(1)).toEqual({ metaH: 1, milhas: 100, dolares: 15 });
    expect(recompensaDaMeta(2)).toEqual({ metaH: 2, milhas: 200, dolares: 30 });
    expect(recompensaDaMeta(4)).toEqual({ metaH: 4, milhas: 400, dolares: 60 });
    expect(recompensaDaMeta(6)).toEqual({ metaH: 6, milhas: 600, dolares: 90 });
  });

  it('dobra o bônus da meta no Plus (RN: 2× milhas e $)', () => {
    expect(recompensaDaMeta(1, 'primeira')).toEqual({ metaH: 1, milhas: 200, dolares: 30 });
    expect(recompensaDaMeta(2, 'primeira')).toEqual({ metaH: 2, milhas: 400, dolares: 60 });
    expect(recompensaDaMeta(4, 'primeira')).toEqual({ metaH: 4, milhas: 800, dolares: 120 });
    expect(recompensaDaMeta(6, 'primeira')).toEqual({ metaH: 6, milhas: 1200, dolares: 180 });
  });

  it('mantém o bônus simples na Econômica, com ou sem a classe explícita', () => {
    expect(recompensaDaMeta(2, 'economica')).toEqual(recompensaDaMeta(2));
    expect(multiplicadorDaMeta('economica')).toBe(1);
    expect(multiplicadorDaMeta('primeira')).toBe(2);
  });

  it('detecta corretamente quando a meta diária foi alcançada', () => {
    expect(metaDiariaAlcancada(119, 2)).toBe(false);
    expect(metaDiariaAlcancada(120, 2)).toBe(true);
    expect(metaDiariaAlcancada(155, 2)).toBe(true);
    expect(metaDiariaAlcancada(60, 0)).toBe(false);
  });

  it('formata chave do dia local em YYYY-MM-DD', () => {
    expect(chaveDoDia(new Date(2026, 10, 5, 14, 30).getTime())).toBe('2026-11-05');
  });
});

