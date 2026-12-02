import { distanciaKm } from '../geo';
import { milhasVoadas, projetar } from '../projecao';
import { AGORA, voo } from './fabrica';

describe('projetar', () => {
  const v = voo(60);

  it('começa na posição coletada e chega ao destino no pouso previsto', () => {
    const p0 = projetar(v, AGORA);
    expect(p0.lat).toBeCloseTo(v.lat, 6);
    const fim = projetar(v, v.pousoPrevistoEm);
    expect(distanciaKm(fim, v.destino)).toBeLessThan(0.01);
    expect(fim.noSolo).toBe(true);
    expect(fim.altitudePes).toBe(0);
  });

  it('desce nos últimos 30 min e mantém o cruzeiro antes', () => {
    expect(projetar(v, AGORA + 20 * 60_000).altitudePes).toBe(35000);
    expect(projetar(v, AGORA + 45 * 60_000).altitudePes).toBe(17500);
  });

  it('lido subindo perto da origem: sobe até o cruzeiro típico e não fica baixo o voo todo', () => {
    const subindo = voo(180, {
      lat: -23.3,
      lon: -46.3,
      altitudePes: 4626,
      destino: { iata: 'SSA', icao: 'SBSV', nome: 'Salvador', cidade: 'Salvador', pais: 'BR', lat: -12.91, lon: -38.33 },
    });
    expect(projetar(subindo, AGORA).altitudePes).toBe(4626);
    expect(projetar(subindo, AGORA + 5 * 60_000).altitudePes).toBe(14626);
    expect(projetar(subindo, AGORA + 60 * 60_000).altitudePes).toBe(32000);
  });

  it('baixo longe da origem (descendo): não sobe', () => {
    expect(projetar(voo(60, { altitudePes: 12000, lat: -22.9, lon: -43.6 }), AGORA + 10 * 60_000).altitudePes).toBe(12000);
  });

  it('fica no destino depois do pouso previsto', () => {
    expect(projetar(v, AGORA + 90 * 60_000).fracao).toBe(1);
  });
});

describe('milhasVoadas', () => {
  it('soma a distância real voada no intervalo', () => {
    const v = voo(60);
    const total = milhasVoadas(v, AGORA, v.pousoPrevistoEm);
    const metade = milhasVoadas(v, AGORA, AGORA + 30 * 60_000);
    expect(total).toBe(Math.round(distanciaKm(v, v.destino) / 1.609344));
    // Com a desaceleração na aproximação, a metade do tempo cobre um pouco mais da metade da distância.
    expect(metade).toBeGreaterThan(total / 2);
    expect(metade).toBeLessThan(total * 0.6);
    expect(milhasVoadas(v, AGORA, AGORA)).toBe(0);
  });
});

describe('aproximação e troca de leitura', () => {
  const { fracaoDoTrecho, posicaoSuavizada, APROXIMACAO_MS, TRANSICAO_MS } = jest.requireActual('../projecao');
  const total = 90 * 60_000;

  it('fração vai de 0 a 1, sempre crescendo', () => {
    expect(fracaoDoTrecho(0, total)).toBe(0);
    expect(fracaoDoTrecho(total, total)).toBe(1);
    let antes = 0;
    for (let t = 0; t <= total; t += 60_000) {
      const f = fracaoDoTrecho(t, total);
      expect(f).toBeGreaterThanOrEqual(antes);
      antes = f;
    }
  });

  it('perto do pouso fica atrás da velocidade constante e desacelera', () => {
    const t = total - 5 * 60_000;
    expect(fracaoDoTrecho(t, total)).toBeLessThan(1);
    const passoNoCruzeiro = fracaoDoTrecho(30 * 60_000, total) - fracaoDoTrecho(29 * 60_000, total);
    const passoNoFim = fracaoDoTrecho(total, total) - fracaoDoTrecho(total - 60_000, total);
    expect(passoNoFim).toBeLessThan(passoNoCruzeiro * 0.6);
    expect(APROXIMACAO_MS).toBe(20 * 60_000);
  });

  it('trecho mais curto que a janela de aproximação também chega a 1', () => {
    const curto = 10 * 60_000;
    expect(fracaoDoTrecho(curto, curto)).toBe(1);
    expect(fracaoDoTrecho(curto / 2, curto)).toBeGreaterThan(0.5);
  });

  it('leitura nova: desliza da posição antiga para a nova, sem salto', () => {
    const antigo = voo(60);
    const novo = { ...antigo, lat: antigo.lat + 0.5, coletadoEm: AGORA + 10 * 60_000 };
    const troca = AGORA + 10 * 60_000;
    const noInicio = posicaoSuavizada(antigo, novo, troca, troca);
    expect(distanciaKm(noInicio, projetar(antigo, troca))).toBeLessThan(0.01);
    const meio = posicaoSuavizada(antigo, novo, troca, troca + TRANSICAO_MS / 2);
    const dAntiga = distanciaKm(meio, projetar(antigo, troca + TRANSICAO_MS / 2));
    const dNova = distanciaKm(meio, projetar(novo, troca + TRANSICAO_MS / 2));
    expect(dAntiga).toBeGreaterThan(1);
    expect(dNova).toBeGreaterThan(1);
    const fim = posicaoSuavizada(antigo, novo, troca, troca + TRANSICAO_MS);
    expect(distanciaKm(fim, projetar(novo, troca + TRANSICAO_MS))).toBeLessThan(0.01);
  });

  it('sem leitura anterior, é a projeção normal', () => {
    const v = voo(60);
    expect(posicaoSuavizada(null, v, 0, AGORA + 60_000)).toEqual(projetar(v, AGORA + 60_000));
  });
});
