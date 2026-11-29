/**
 * Emblema físico de cada nível de status de viajante (RN-15):
 * Turista (Cobre) → Mochileiro (Prata) → Viajante (Ouro) → Explorador (Platina)
 * → Desbravador (Esmeralda) → Cidadão do mundo (Rubi) → Nômade (Diamante).
 */
import { Image, StyleSheet, View } from 'react-native';

import type { NivelId } from '@/domain/status/niveis';

const EMBLEMA: Record<NivelId, number> = {
  turista: require('../../../assets/emblemas/turista.png'),
  mochileiro: require('../../../assets/emblemas/mochileiro.png'),
  viajante: require('../../../assets/emblemas/viajante.png'),
  explorador: require('../../../assets/emblemas/explorador.png'),
  desbravador: require('../../../assets/emblemas/desbravador.png'),
  'cidadao-do-mundo': require('../../../assets/emblemas/cidadao-do-mundo.png'),
  nomade: require('../../../assets/emblemas/nomade.png'),
};

export function EmblemaDeNivel({
  nivel,
  tamanho = 44,
  apagado = false,
}: {
  nivel: NivelId;
  tamanho?: number;
  /** Níveis futuros ainda não alcançados aparecem em opacidade reduzida. */
  apagado?: boolean;
}) {
  return (
    <View style={[styles.wrap, { width: tamanho, height: tamanho }, apagado && styles.apagado]}>
      <Image
        source={EMBLEMA[nivel]}
        style={{ width: tamanho, height: tamanho }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  apagado: { opacity: 0.32 },
});

