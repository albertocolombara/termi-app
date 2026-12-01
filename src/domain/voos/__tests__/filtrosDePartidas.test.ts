import { filtrarPorLuz, filtrarPorPaisNovo } from '../filtrosDePartidas';
import { filtrarDestinosFaltantesNaMala, filtrarPorRegiao } from '../regioes';
import { voo } from './fabrica';

const agora = Date.UTC(2026, 2, 20, 12);

function candidato(pais: string | null, coletadoEm = agora, minutos = 50, lon = 0, regiao = 'frankfurt') {
  const base = voo(minutos);
  return { voo: {
    ...base,
    destino: { ...base.destino, pais, lat: 0, lon },
    lat: 0,
    lon,
    regiao,
    coletadoEm,
    pousoPrevistoEm: coletadoEm + minutos * 60_000,
  } };
}

it('considera o país do destino, exclui país desconhecido e preserva a ordem', () => {
  const portugal = candidato(' pt ');
  const brasil = candidato('BR');
  const desconhecido = candidato(null);
  const japao = candidato('JP');
  const lista = [portugal, brasil, desconhecido, japao];
  expect(filtrarPorPaisNovo(lista, new Set(['BR']))).toEqual([portugal, japao]);
  expect(filtrarPorPaisNovo(lista, new Set())).toEqual([portugal, brasil, japao]);
});

it('classifica dia e noite pela luz ao longo da projeção', () => {
  const dia = candidato('GH', agora, 50, 0);
  const noite = candidato('KI', agora, 50, 175);
  const encerrado = candidato('GB', agora, 0);
  const lista = [noite, dia, encerrado];
  expect(filtrarPorLuz(lista, 'dia', agora)).toEqual([dia]);
  expect(filtrarPorLuz(lista, 'noite', agora)).toEqual([noite]);
  expect(filtrarPorLuz(lista, 'qualquer', agora)).toBe(lista);
});

it('encontra o crepúsculo projetado mesmo quando o voo começa de dia', () => {
  const inicio = Date.UTC(2026, 2, 20, 16, 40);
  const curto = candidato('GH', inicio, 20);
  const comPorDoSol = candidato('GH', inicio, 100);
  expect(filtrarPorLuz([curto, comPorDoSol], 'crepusculo', inicio)).toEqual([comPorDoSol]);
});

it('combina região, mala, país inédito e luz', () => {
  const atende = candidato('PT');
  const visitado = candidato('GB');
  const noite = candidato('IE', agora, 50, 175);
  const foraDaRegiao = candidato('ES', agora, 50, 0, 'sao-paulo');
  const semSouvenir = candidato('CH');
  const candidatos = [visitado, noite, foraDaRegiao, atende, semSouvenir];
  const naRegiao = filtrarPorRegiao(candidatos, 'europa');
  const faltamNaMala = filtrarDestinosFaltantesNaMala(naRegiao, new Set(['PT', 'GB', 'IE', 'ES']), new Set());
  const novos = filtrarPorPaisNovo(faltamNaMala, new Set(['GB']));
  expect(filtrarPorLuz(novos, 'dia', agora)).toEqual([atende]);
});
