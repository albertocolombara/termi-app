import type { Aeroporto } from '@/domain/voos/tipos';

import { dataRelativa, ePrimeiroPouso, inicioDoPeriodo, resumoDoDiario, rotasVoadas, rotuloDoDia, voosDoPeriodo, voosPorDia, type VooDoDiario } from '../historico';

const aeroporto = (iata: string, lat: number, lon: number): Aeroporto => ({ iata, icao: null, nome: null, cidade: iata, pais: null, lat, lon });
const BCN = aeroporto('BCN', 41.3, 2.08);
const LHR = aeroporto('LHR', 51.47, -0.45);
const GRU = aeroporto('GRU', -23.43, -46.47);

// Quarta-feira, 25/11/2026, 15:00 no horário do aparelho.
const AGORA = new Date(2026, 10, 25, 15, 0).getTime();
const em = (dia: number, hora = 10) => new Date(2026, 10, dia, hora, 0).getTime();

const voo = (id: string, origem: Aeroporto, destino: Aeroporto, encerrouEm: number, extra: Partial<VooDoDiario> = {}): VooDoDiario => ({
  id,
  callsign: `TST${id}`,
  companhiaPais: null,
  origem,
  destino,
  embarcouEm: encerrouEm - 50 * 60_000,
  encerrouEm,
  tempoEscolhidoMin: 50,
  minutosFoco: 50,
  milhas: 400,
  milhasVoadas: extra.milhas ?? 400,
  resultado: 'pousou',
  categoria: null,
  foco: '',
  ...extra,
});

describe('rotasVoadas', () => {
  it('junta voos no mesmo trecho e mostra o mais recente', () => {
    const rotas = rotasVoadas([voo('1', BCN, LHR, em(20)), voo('2', GRU, BCN, em(21)), voo('3', BCN, LHR, em(24))]);
    expect(rotas.map((r) => r.chave)).toEqual(['BCN>LHR', 'GRU>BCN']);
    expect(rotas[0]).toMatchObject({ voos: 2, ultimoVoo: { id: '3' } });
  });

  it('ida e volta são trechos diferentes', () => {
    expect(rotasVoadas([voo('1', BCN, LHR, em(20)), voo('2', LHR, BCN, em(21))])).toHaveLength(2);
  });

  it('sem voos, sem rotas', () => {
    expect(rotasVoadas([])).toEqual([]);
  });

  it('só pousos completos fecham a rota (pousou antes fica fora do globo)', () => {
    const rotas = rotasVoadas([voo('1', BCN, LHR, em(20)), voo('2', GRU, BCN, em(21), { resultado: 'pousou_antes' })]);
    expect(rotas.map((r) => r.chave)).toEqual(['BCN>LHR']);
  });
});

describe('resumoDoDiario', () => {
  it('concluídos são só os que pousaram; minutos e milhas somam também quem pousou antes', () => {
    expect(
      resumoDoDiario([voo('1', BCN, LHR, em(20)), voo('2', BCN, LHR, em(21), { resultado: 'pousou_antes', minutosFoco: 20, milhas: 150 })]),
    ).toEqual({ voos: 2, concluidos: 1, minutos: 70, milhas: 550, milhasVoadas: 550 });
  });

  it('no Plus, milhas de status dobram e a distância voada continua a real', () => {
    expect(resumoDoDiario([voo('1', BCN, LHR, em(20), { milhas: 800, milhasVoadas: 400 })])).toMatchObject({ milhas: 800, milhasVoadas: 400 });
  });
});

describe('ePrimeiroPouso', () => {
  it('só reconhece a primeira chegada completa, mesmo após pousar antes', () => {
    const antecipado = voo('1', BCN, LHR, em(20), { resultado: 'pousou_antes' });
    const primeiro = voo('2', BCN, LHR, em(21));
    const segundo = voo('3', GRU, BCN, em(22));
    const historico = [segundo, primeiro, antecipado];

    expect(ePrimeiroPouso(historico, primeiro.id)).toBe(true);
    expect(ePrimeiroPouso(historico, segundo.id)).toBe(false);
    expect(ePrimeiroPouso(historico, antecipado.id)).toBe(false);
    expect(ePrimeiroPouso([antecipado], antecipado.id)).toBe(false);
    expect(ePrimeiroPouso([], primeiro.id)).toBe(false);
  });
});

describe('períodos', () => {
  it('a semana começa na segunda-feira', () => {
    expect(inicioDoPeriodo('semana', AGORA)).toBe(new Date(2026, 10, 23).getTime());
    expect(inicioDoPeriodo('dia', AGORA)).toBe(new Date(2026, 10, 25).getTime());
    expect(inicioDoPeriodo('mes', AGORA)).toBe(new Date(2026, 10, 1).getTime());
    expect(inicioDoPeriodo('ano', AGORA)).toBe(new Date(2026, 0, 1).getTime());
  });

  it('domingo ainda é da semana que começou na segunda anterior', () => {
    expect(inicioDoPeriodo('semana', new Date(2026, 10, 29, 20).getTime())).toBe(new Date(2026, 10, 23).getTime());
  });

  it('filtra os voos do período', () => {
    const voos = [voo('1', BCN, LHR, em(2)), voo('2', BCN, LHR, em(22)), voo('3', BCN, LHR, em(24)), voo('4', BCN, LHR, em(25, 9))];
    expect(voosDoPeriodo(voos, 'dia', AGORA).map((v) => v.id)).toEqual(['4']);
    expect(voosDoPeriodo(voos, 'semana', AGORA).map((v) => v.id)).toEqual(['3', '4']);
    expect(voosDoPeriodo(voos, 'mes', AGORA)).toHaveLength(4);
  });
});

describe('dataRelativa', () => {
  it('hoje, ontem e data curta', () => {
    expect(dataRelativa(em(25, 8), AGORA)).toBe('hoje');
    expect(dataRelativa(em(24, 23), AGORA)).toBe('ontem');
    expect(dataRelativa(em(20), AGORA)).toBe('20 nov');
  });
});

describe('diário por dia', () => {
  it('rótulos dos dias', () => {
    expect(rotuloDoDia(em(25, 8), AGORA)).toBe('Hoje');
    expect(rotuloDoDia(em(24), AGORA)).toBe('Ontem');
    expect(rotuloDoDia(em(16), AGORA)).toBe('Seg, 16 nov');
  });

  it('agrupa voos do mesmo dia', () => {
    const grupos = voosPorDia([voo('1', BCN, LHR, em(25, 9)), voo('2', BCN, LHR, em(25, 8)), voo('3', BCN, LHR, em(16))], AGORA);
    expect(grupos.map((g) => [g.dia, g.voos.length])).toEqual([
      ['Hoje', 2],
      ['Seg, 16 nov', 1],
    ]);
  });
});
