import { useEffect } from 'react';
import { Skia } from '@shopify/react-native-skia';

import { ATRASO_LIBERACAO_DE_IMAGEM_MS } from './tiles';

let descartePendente: ReturnType<typeof setTimeout> | undefined;

export function useLiberarCacheSkiaAoSair() {
  useEffect(() => {
    clearTimeout(descartePendente);
    const skia = Skia as typeof Skia & {
      purgeRasterResourceCache?: () => void;
      purgeGpuResourceCache?: () => void;
    };
    if (!skia.purgeRasterResourceCache && !skia.purgeGpuResourceCache) return;

    return () => {
      // Aguarda o descarte dos últimos mosaicos enfileirados durante o desmonte.
      clearTimeout(descartePendente);
      descartePendente = setTimeout(() => {
        skia.purgeRasterResourceCache?.();
        skia.purgeGpuResourceCache?.();
      }, ATRASO_LIBERACAO_DE_IMAGEM_MS + 1000);
    };
  }, []);
}
