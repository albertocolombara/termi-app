import { act, renderHook } from '@testing-library/react-native';
import { Skia } from '@shopify/react-native-skia';

import { useLiberarCacheSkiaAoSair } from '../useLiberarCacheSkiaAoSair';

jest.mock('@shopify/react-native-skia', () => ({
  Skia: { purgeRasterResourceCache: jest.fn(), purgeGpuResourceCache: jest.fn() },
}));

const { purgeRasterResourceCache: purgarRaster, purgeGpuResourceCache: purgarGpu } = Skia as typeof Skia & {
  purgeRasterResourceCache: jest.Mock;
  purgeGpuResourceCache: jest.Mock;
};

beforeEach(() => {
  jest.useFakeTimers();
  purgarRaster.mockClear();
  purgarGpu.mockClear();
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

test('libera o cache depois de a cabine desmontar e os mosaicos terem tempo de sair', async () => {
  const cabine = await renderHook(useLiberarCacheSkiaAoSair);
  await act(async () => { jest.advanceTimersByTime(4000); });
  expect(purgarRaster).not.toHaveBeenCalled();
  expect(purgarGpu).not.toHaveBeenCalled();

  await cabine.unmount();
  await act(async () => { jest.advanceTimersByTime(2000); });
  expect(purgarRaster).not.toHaveBeenCalled();
  expect(purgarGpu).not.toHaveBeenCalled();

  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(purgarRaster).toHaveBeenCalledTimes(1);
  expect(purgarGpu).toHaveBeenCalledTimes(1);
});

test('um novo voo cancela o descarte agendado pela cabine anterior', async () => {
  const primeira = await renderHook(useLiberarCacheSkiaAoSair);
  await primeira.unmount();
  await act(async () => { jest.advanceTimersByTime(1000); });

  const segunda = await renderHook(useLiberarCacheSkiaAoSair);
  await act(async () => { jest.advanceTimersByTime(4000); });
  expect(purgarRaster).not.toHaveBeenCalled();
  expect(purgarGpu).not.toHaveBeenCalled();

  await segunda.unmount();
  await act(async () => { jest.advanceTimersByTime(3000); });
  expect(purgarRaster).toHaveBeenCalledTimes(1);
  expect(purgarGpu).toHaveBeenCalledTimes(1);
});
