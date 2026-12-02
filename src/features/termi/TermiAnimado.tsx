import { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Rive, { AutoBind, Fit, useRive } from 'rive-react-native';

import { Suitcase } from '@/ds/Icon';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ARQUIVO = require('../../../assets/rive/termi.riv');

/** Posição da grade de 100 unidades do SVG na pose neutra do artboard. */
export const ARTBOARD_TERMI = { lado: 400, escalaDoSvg: 2.2, origemX: 90, origemY: 133 } as const;
export const DURACAO_EMBARCOU_MS = 2600;

type Cena = {
  esteira?: boolean;
  pensando?: boolean;
  embarcou?: boolean;
  /** Dispara o gatilho `novoVoo` (comemoração feliz com estrelinhas, 3,2 s). Número > 0 re-dispara a cada incremento. */
  comemorar?: boolean | number;
  /** Deslocamento dos dois olhos em unidades do artboard. */
  olhar?: { x: number; y: number };
  tamanho: number;
};

function CenaRive({ esteira = false, pensando = false, embarcou = false, comemorar = false, olhar, tamanho }: Cena) {
  const [setRef, rive] = useRive();
  const jaEmbarcou = useRef(false);
  const ultimoComemorar = useRef<boolean | number>(false);
  const x = olhar?.x ?? 0;
  const y = olhar?.y ?? 0;

  useEffect(() => {
    rive?.setBoolean('esteira', esteira);
    rive?.setBoolean('pensando', pensando);
  }, [rive, esteira, pensando]);

  useEffect(() => {
    rive?.setNumber('olharX', x);
    rive?.setNumber('olharY', y);
  }, [rive, x, y]);

  useEffect(() => {
    if (rive && embarcou && !jaEmbarcou.current) {
      rive.trigger('embarcou');
      jaEmbarcou.current = true;
    }
  }, [rive, embarcou]);

  useEffect(() => {
    if (!rive) return;
    const ativo = typeof comemorar === 'number' ? comemorar > 0 : comemorar;
    if (ativo && comemorar !== ultimoComemorar.current) {
      rive.trigger('novoVoo');
      ultimoComemorar.current = comemorar;
    }
  }, [rive, comemorar]);

  return (
    <Rive
      ref={setRef}
      source={ARQUIVO}
      artboardName="Termi"
      stateMachineName="State Machine 1"
      dataBinding={AutoBind(true)}
      fit={Fit.Contain}
      autoplay
      style={{ width: tamanho, height: tamanho }}
    />
  );
}

export function TermiAnimado({ rotulo, style, ...cena }: Cena & { rotulo: string; style?: StyleProp<ViewStyle> }) {
  const reduzir = useReducedMotion();
  const { tamanho } = cena;
  const escala = tamanho / ARTBOARD_TERMI.lado;
  return (
    <View style={[{ width: tamanho, height: tamanho }, style]} accessible accessibilityRole="image" accessibilityLabel={rotulo}>
      {reduzir ? (
        <View style={{ position: 'absolute', left: ARTBOARD_TERMI.origemX * escala, top: ARTBOARD_TERMI.origemY * escala }}>
          <Suitcase size={100 * ARTBOARD_TERMI.escalaDoSvg * escala} />
        </View>
      ) : (
        <CenaRive {...cena} />
      )}
    </View>
  );
}
