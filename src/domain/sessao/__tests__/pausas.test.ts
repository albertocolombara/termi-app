import { agendaDePausas, ajustarPausas, horariosDasPausas, PAUSA_MAXIMA_MIN } from '../pausas';

describe('agendaDePausas — serviço de bordo (RN-05 a RN-07)', () => {
  it('segue os exemplos do PRD no ciclo de 25 min', () => {
    expect(agendaDePausas(52, 25)).toHaveLength(1);
    expect(agendaDePausas(90, 25)).toHaveLength(2);
    expect(agendaDePausas(180, 25)).toHaveLength(5);
  });

  it('sugere uma pausa de 3 min no meio quando o ciclo não cabe', () => {
    expect(agendaDePausas(15, 25)).toEqual([{ inicioMin: 6, fimMin: 9 }]);
    expect(agendaDePausas(25, 50)).toEqual([{ inicioMin: 11, fimMin: 14 }]);
    expect(agendaDePausas(15, 'desligado')).toEqual([]);
    for (let total = 15; total <= 360; total++) {
      expect(ajustarPausas(total, [], 0, 1, 5)).toHaveLength(1);
    }
  });

  it('exige folga mínima de 10 min depois da pausa', () => {
    expect(agendaDePausas(37, 25)).toEqual([{ inicioMin: 17, fimMin: 20 }]);
    // Sobram exatamente 10 min em 40 → pausa permitida.
    expect(agendaDePausas(40, 25)).toEqual([{ inicioMin: 25, fimMin: 30 }]);
    // 1h30: a 3ª pausa (85–90) terminaria no pouso → só 2.
    expect(agendaDePausas(90, 25)).toEqual([
      { inicioMin: 25, fimMin: 30 },
      { inicioMin: 55, fimMin: 60 },
    ]);
  });

  it('usa pausa de no máximo 5 min também no ciclo de 50 min', () => {
    const pausas = agendaDePausas(120, 50);
    expect(pausas).toEqual([
      { inicioMin: 50, fimMin: 55 },
      { inicioMin: 105, fimMin: 110 },
    ]);
    for (const p of [...pausas, ...agendaDePausas(360, 25), ...agendaDePausas(360, 50)]) {
      expect(p.fimMin - p.inicioMin).toBeLessThanOrEqual(PAUSA_MAXIMA_MIN);
    }
  });

  it('não agenda pausas com o serviço de bordo desligado', () => {
    expect(agendaDePausas(180, 'desligado')).toEqual([]);
  });

  it('redistribui só as pausas futuras, preservando a atual e permitindo zerar a agenda', () => {
    const agenda = agendaDePausas(90, 25);
    expect(ajustarPausas(90, agenda, 26, 1, 3)).toEqual([agenda[0], { inicioMin: 58, fimMin: 61 }]);
    expect(ajustarPausas(90, agenda, 26, 0, 3)).toEqual([agenda[0]]);
    expect(ajustarPausas(90, agenda, 26, 1, 5)).toBe(agenda);
    expect(ajustarPausas(90, agenda, 86, 1, 3)).toBeNull();
  });

  it('converte para horários a partir do embarque', () => {
    const embarque = Date.UTC(2026, 10, 19, 12, 0);
    expect(horariosDasPausas(embarque, [{ inicioMin: 25, fimMin: 30 }])).toEqual([
      { inicio: embarque + 25 * 60_000, fim: embarque + 30 * 60_000 },
    ]);
  });
});
