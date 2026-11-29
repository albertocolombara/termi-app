import { chaveDoDia, metaDiariaAlcancada, recompensaDaMeta } from '../metaDiaria';

describe('metaDiaria', () => {
  it('calcula recompensa proporcional de +100 milhas e +$15 por hora', () => {
    expect(recompensaDaMeta(1)).toEqual({ metaH: 1, milhas: 100, dolares: 15 });
    expect(recompensaDaMeta(2)).toEqual({ metaH: 2, milhas: 200, dolares: 30 });
    expect(recompensaDaMeta(4)).toEqual({ metaH: 4, milhas: 400, dolares: 60 });
    expect(recompensaDaMeta(6)).toEqual({ metaH: 6, milhas: 600, dolares: 90 });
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

