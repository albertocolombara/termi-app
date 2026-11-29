import { filtrarDestinosFaltantesNaMala, filtrarPorRegiao, filtrosDisponiveis } from '../regioes';
import { voo } from './fabrica';

describe('filtros de região', () => {
  const lista = [
    { voo: voo(50, { regiao: 'frankfurt' }) },
    { voo: voo(52, { regiao: 'sao-paulo' }) },
    { voo: voo(53, { regiao: 'buenos-aires' }) },
    { voo: voo(54, { regiao: 'joanesburgo' }) },
    { voo: voo(55, { regiao: 'nova-regiao' }) },
  ];

  it('agrupa as regiões do coletor (incluindo Buenos Aires e Joanesburgo)', () => {
    expect(filtrarPorRegiao(lista, 'europa')).toHaveLength(1);
    expect(filtrarPorRegiao(lista, 'america-do-sul')).toHaveLength(2);
    expect(filtrarPorRegiao(lista, 'africa')).toHaveLength(1);
    expect(filtrarPorRegiao(lista, 'qualquer')).toHaveLength(5);
  });

  it('só oferece filtros com voos', () => {
    expect(filtrosDisponiveis(lista)).toEqual(['qualquer', 'europa', 'america-do-sul', 'africa']);
  });
});

describe('filtrarDestinosFaltantesNaMala', () => {
  const catalogo = new Set(['BR', 'PT', 'JP']);
  const mala = new Set(['BR']);

  const lista = [
    { voo: voo(50, { destino: { icao: 'SBGR', iata: 'GRU', nome: 'Guarulhos', cidade: 'São Paulo', pais: 'BR', lat: -23.4, lon: -46.4 } }) },
    { voo: voo(52, { destino: { icao: 'LPPT', iata: 'LIS', nome: 'Lisboa', cidade: 'Lisboa', pais: 'pt', lat: 38.7, lon: -9.1 } }) },
    { voo: voo(54, { destino: { icao: 'EGLL', iata: 'LHR', nome: 'Heathrow', cidade: 'Londres', pais: 'GB', lat: 51.4, lon: -0.4 } }) },
  ];

  it('mantém apenas destinos com souvenir no catálogo que ainda não estão na mala', () => {
    const res = filtrarDestinosFaltantesNaMala(lista, catalogo, mala);
    expect(res).toHaveLength(1);
    expect(res[0].voo.destino.iata).toBe('LIS');
  });
});
