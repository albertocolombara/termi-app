import { arquivoDaNuvem } from '@/data/nuvens/nuvens';
import { makeAtlasDeNuvens } from '../nuvens';

jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('../tiles', () => ({ liberar: jest.fn() }));
jest.mock('@/data/nuvens/nuvens', () => ({
  versaoDasNuvens: () => 'teste',
  arquivoDaNuvem: jest.fn(),
}));

it('compartilha o carregamento entre posições do mesmo mosaico e tenta novamente após uma falha', async () => {
  const arquivo = jest.mocked(arquivoDaNuvem);
  let terminar!: (resultado: null) => void;
  const espera = new Promise<null>((resolve) => { terminar = resolve; });
  arquivo.mockReturnValue(espera);
  const relogio = jest.spyOn(Date, 'now').mockReturnValue(0);
  const atlas = makeAtlasDeNuvens(jest.fn());
  try {
    atlas.update(37, -122);
    atlas.update(37.01, -122);
    await Promise.resolve();
    expect(arquivo).toHaveBeenCalledTimes(8);
    terminar(null);
    await new Promise<void>((resolve) => setImmediate(resolve));
    atlas.update(37.02, -122);
    await Promise.resolve();
    expect(arquivo).toHaveBeenCalledTimes(8);
    relogio.mockReturnValue(60_001);
    atlas.update(37.03, -122);
    await Promise.resolve();
    expect(arquivo).toHaveBeenCalledTimes(16);
  } finally {
    terminar(null);
    atlas.dispose();
    relogio.mockRestore();
  }
});
