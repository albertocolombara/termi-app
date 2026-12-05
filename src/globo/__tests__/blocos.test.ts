import { Skia, type SkImage, type SkSurface } from '@shopify/react-native-skia';
import { scheduleOnUI } from 'react-native-worklets';

import { ATRASO_LIBERACAO_DE_IMAGEM_MS } from '@/janela/tiles';
import { criarMosaico } from '../blocos';

jest.mock('@shopify/react-native-skia', () => ({
  Skia: { Surface: { Make: jest.fn() }, Color: jest.fn(), Paint: () => ({ dispose: jest.fn() }) },
}));
jest.mock('react-native-worklets', () => ({ scheduleOnUI: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Directory: class { exists = true; list = () => []; },
  File: class { exists = true; size = 0; },
  Paths: { cache: 'cache' },
}));
jest.mock('@/config/env', () => ({ env: { tilesBaseUrl: '' } }));
jest.mock('@/services/rede/medidor', () => ({ ORIGEM_GLOBO: {} }));
jest.mock('@/janela/tiles', () => ({
  ATRASO_LIBERACAO_DE_IMAGEM_MS: 2000,
  liberarCanvasDoMosaico: jest.fn(),
  liberar: (imagem: SkImage | null) => imagem?.dispose(),
}));

function simularImagem() {
  const imagem = {
    makeNonTextureImage: () => imagem,
    dispose: jest.fn(),
    resetExternalMemoryPressure: jest.fn(),
  };
  jest.mocked(Skia.Surface.Make).mockReturnValueOnce({
    getCanvas: () => ({ clear: jest.fn() }),
    flush: jest.fn(),
    makeImageSnapshot: () => imagem,
    dispose: jest.fn(),
  } as unknown as SkSurface);
  return imagem;
}

it('retira a pressão da interface ao trocar um mosaico e ao desmontar o Globo', async () => {
  jest.useFakeTimers();
  try {
    const anterior = simularImagem();
    const atual = simularImagem();
    const entregar = jest.fn();
    const mosaico = criarMosaico('dia', 2048, entregar);
    mosaico.atualizar(4, 38, -86);
    await jest.advanceTimersByTimeAsync(0);
    mosaico.atualizar(4, 38, -62);
    await jest.advanceTimersByTimeAsync(0);
    expect(entregar).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(ATRASO_LIBERACAO_DE_IMAGEM_MS - 1);
    expect(scheduleOnUI).not.toHaveBeenCalled();
    expect(anterior.dispose).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    expect(anterior.dispose).toHaveBeenCalledTimes(1);
    expect(anterior.resetExternalMemoryPressure).not.toHaveBeenCalled();
    jest.mocked(scheduleOnUI).mock.calls[0][0]();
    expect(anterior.resetExternalMemoryPressure).toHaveBeenCalledTimes(1);
    expect(atual.dispose).not.toHaveBeenCalled();

    mosaico.dispose();
    await jest.advanceTimersByTimeAsync(ATRASO_LIBERACAO_DE_IMAGEM_MS);
    expect(atual.dispose).toHaveBeenCalledTimes(1);
    jest.mocked(scheduleOnUI).mock.calls[1][0]();
    expect(atual.resetExternalMemoryPressure).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});
