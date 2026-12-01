import type { Voo } from '@/domain/voos/tipos';

import { avioesNoAr, fixarVooDaPrevia, momentoDoDia, rotasDeExemplo, vooDaJanela, vooEmDestaque, voosDeExemplo, voosDoPainelDaPrevia } from '../voos';

const AGORA = Date.UTC(2026, 10, 26, 12);
const aeroporto = (cidade: string, pais: string, lat: number, lon: number) => ({ iata: cidade.slice(0, 3).toUpperCase(), icao: null, nome: null, cidade, pais, lat, lon });

function voo(hex: string, minutos: number, extra: Partial<Voo> = {}): Voo {
  return {
    hex,
    callsign: `TST${hex}`,
    companhia: 'TST',
    companhiaPais: 'BR',
    companhiaNome: `Companhia ${hex}`,
    aeronave: null,
    origem: aeroporto('Recife', 'BR', -8.1, -34.9),
    destino: aeroporto('Lisboa', 'PT', 38.7, -9.1),
    lat: 10,
    lon: -25,
    altitudePes: 36_000,
    velocidadeNos: 480,
    rumo: 40,
    distanciaRestanteKm: minutos * 14,
    pousoPrevistoEm: AGORA + minutos * 60_000,
    coletadoEm: AGORA,
    regiao: 'teste',
    ...extra,
  };
}

describe('voos do onboarding', () => {
  it('conta cada avião no ar uma vez', () => {
    expect(avioesNoAr([voo('a', 60), voo('a', 60), voo('b', 30), voo('c', -5)], AGORA)).toBe(2);
  });

  it('destaque: rota internacional mais longa com pelo menos 45 min', () => {
    const domestico = voo('d', 400, { destino: aeroporto('Salvador', 'BR', -12.9, -38.5) });
    const curto = voo('c', 30);
    const longo = voo('l', 300);
    const medio = voo('m', 120);
    expect(vooEmDestaque([domestico, curto, medio, longo], AGORA)?.hex).toBe('l');
    expect(vooEmDestaque([curto], AGORA)).toBeNull();
  });

  it('janela: prefere o voo na hora dourada', () => {
    const a = voo('a', 200, { lat: 0 });
    const b = voo('b', 100, { lat: 50 });
    const sol = (lat: number) => (lat > 40 ? 5 : 60);
    expect(vooDaJanela([a, b], AGORA, sol)?.hex).toBe('b');
  });

  it('sorteia entre 15 min e 3 h até o pouso, com limites exatos e sem duplicar aviões', () => {
    const minimo = voo('minimo', 15);
    const maximo = voo('maximo', 180);
    const abaixo = voo('abaixo', 15, { pousoPrevistoEm: minimo.pousoPrevistoEm - 1 });
    const acima = voo('acima', 180, { pousoPrevistoEm: maximo.pousoPrevistoEm + 1 });
    const pousado = voo('pousado', 0);
    const lista = [pousado, abaixo, acima, minimo, minimo, maximo];
    expect(fixarVooDaPrevia(null, true, lista, AGORA, 0)).toBe(minimo);
    expect(fixarVooDaPrevia(null, true, lista, AGORA, 0.5)).toBe(maximo);
    expect(fixarVooDaPrevia(null, true, [pousado, abaixo, acima], AGORA, 0)).toBeNull();
  });

  it('não apresenta o cache de ontem como voo ao vivo', () => {
    expect(fixarVooDaPrevia(null, false, [voo('ontem', 25)], AGORA, 0)).toBeNull();
  });

  it('preserva o primeiro voo ao atualizar o cache ou chegar ao pouso', () => {
    const primeiro = voo('primeiro', 26);
    const escolhido = fixarVooDaPrevia(null, true, [primeiro, voo('outro', 90)], AGORA, 0);
    expect(escolhido).toBe(primeiro);
    expect(voosDoPainelDaPrevia([voo('novo', 25)], escolhido, AGORA, [0])[0]).toBe(primeiro);
    expect(fixarVooDaPrevia(escolhido, true, [voo('novo', 25)], AGORA, 0.8)).toBe(primeiro);
    expect(fixarVooDaPrevia(escolhido, false, [], primeiro.pousoPrevistoEm, 0.8)).toBe(primeiro);
  });

  it('mostra o destaque antes dos outros voos sorteados, com durações variadas e sem repetições', () => {
    const destaque = voo('destaque', 20);
    const lista = [voo('a', 17), voo('b', 56), voo('b', 56), voo('c', 95), voo('d', 180), voo('e', 140)];
    const voos = [voo('pousado', 0), voo('curto', 10), destaque, ...lista, voo('plus', 181)];
    expect(voosDoPainelDaPrevia(voos, destaque, AGORA, [0.99, 0.5, 0, 0, 0]).map((v) => v.hex))
      .toEqual(['destaque', 'e', 'c', 'a', 'b']);
    expect(voosDoPainelDaPrevia(lista, null, AGORA, [0, 0, 0, 0, 0]).map((v) => v.hex))
      .toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('retira do painel o destaque e os demais voos assim que ficam abaixo dos 15 min', () => {
    const destaque = voo('destaque', 15);
    const outroNoLimite = voo('outro', 15);
    const maisLongo = voo('longo', 30);
    const lista = [outroNoLimite, maisLongo];
    expect(voosDoPainelDaPrevia(lista, destaque, AGORA, [0, 0])).toEqual([destaque, outroNoLimite, maisLongo]);
    expect(voosDoPainelDaPrevia(lista, destaque, AGORA + 1, [0, 0])).toEqual([maisLongo]);
  });

  it('momento do dia pela elevação do sol', () => {
    expect(momentoDoDia(30, 29)).toBe('dia');
    expect(momentoDoDia(-20, -21)).toBe('noite');
    expect(momentoDoDia(4, 3)).toBe('por-do-sol');
    expect(momentoDoDia(4, 5)).toBe('nascer-do-sol');
  });

  it('exemplos: perto do tempo e de companhias diferentes', () => {
    const lista = [
      voo('a', 120, { companhiaNome: 'X' }),
      voo('b', 118, { companhiaNome: 'X' }),
      voo('c', 125, { companhiaNome: 'Y' }),
      voo('d', 60, { companhiaNome: 'Z' }),
      voo('e', 130, { companhiaNome: 'W' }),
    ];
    expect(voosDeExemplo(lista, 120, AGORA).map((v) => v.hex)).toEqual(['a', 'c', 'e']);
    expect(voosDeExemplo(lista.slice(0, 2), 120, AGORA).map((v) => v.hex)).toEqual(['a', 'b']);
  });

  it('rotas de exemplo sem repetir o par de cidades', () => {
    expect(rotasDeExemplo([voo('a', 100), voo('b', 200)])).toHaveLength(1);
  });
});
