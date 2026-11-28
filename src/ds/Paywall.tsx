/**
 * Peças do paywall (Figma: "Paywall / Plano" 258:1982 e o indicador de "Paywall / Benefícios").
 * Só aparência: preços e textos vêm de quem usa.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';

import { haptic } from './haptics';
import { motion, useStateProgress } from './motion';
import { Text } from './Text';
import { color as C, radius, space } from './tokens';

const PLANO_PRESS_TRANSITION = {
  transform: [{ scale: 1 }],
  transitionProperty: 'transform',
  transitionDuration: motion.duration.press,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as const;

export type PaywallPlanoProps = {
  nome: string;
  preco: string;
  periodo: string;
  selecionado: boolean;
  /** Etiqueta no topo (ex.: "Economize 50%"). Só com dado real (RN-21). */
  etiqueta?: string;
  accessibilityLabel: string;
  onPress: () => void;
};

export function PaywallPlano({ nome, preco, periodo, selecionado, etiqueta, accessibilityLabel, onPress }: PaywallPlanoProps) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const progresso = useStateProgress(selecionado, motion.duration.short4);

  const estiloEstado = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progresso.value, [0, 1], [C.surface.default, C.accent.subtle]),
    borderColor: interpolateColor(progresso.value, [0, 1], [C.border.default, C.accent.default]),
    borderWidth: interpolate(progresso.value, [0, 1], [1, 2]),
  }));

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: selecionado }}
      accessibilityLabel={accessibilityLabel}
      pressRetentionOffset={16}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      onPress={() => {
        haptic.selecao();
        onPress();
      }}
      style={styles.planoWrap}
    >
      <Animated.View style={[styles.plano, PLANO_PRESS_TRANSITION, !reduced && pressed && styles.planoPressed, estiloEstado]}>
        <Text variant="Body/Medium 14" tone="secondary" numberOfLines={1}>
          {nome}
        </Text>
        <Text variant="Heading/Sheet 22" style={styles.preco} numberOfLines={1} adjustsFontSizeToFit>
          {preco}
        </Text>
        <Text variant="Caption/Regular 12" tone="tertiary" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
          {periodo}
        </Text>
        {etiqueta ? (
          // A etiqueta pode passar das bordas do card (em telas estreitas o card tem ~110 px e o texto era cortado).
          <View style={styles.faixaDaEtiqueta} pointerEvents="none">
            <View style={styles.etiqueta}>
              <Text variant="Caption/Strong 12" style={styles.textoDaEtiqueta} numberOfLines={1}>
                {etiqueta}
              </Text>
            </View>
          </View>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Pontos de página: o atual é um traço amarelo.
 * Quando `progresso` (índice fracionário do scroll, ex.: `scrollX / largura`) é passado,
 * acompanha o arraste 1:1 na UI thread; sem ele, anima na troca discreta de `atual`.
 */
export function IndicadorDePaginas({
  total,
  atual,
  progresso,
}: {
  total: number;
  atual: number;
  progresso?: SharedValue<number>;
}) {
  return (
    <View style={styles.indicador} accessible accessibilityRole="adjustable" accessibilityValue={{ min: 1, max: total, now: atual + 1 }}>
      {Array.from({ length: total }, (_, i) => (
        <PontoDePagina key={i} indice={i} ativo={i === atual} progresso={progresso} />
      ))}
    </View>
  );
}

function PontoDePagina({ indice, ativo, progresso }: { indice: number; ativo: boolean; progresso?: SharedValue<number> }) {
  const discreto = useStateProgress(ativo, motion.duration.short4);

  const estilo = useAnimatedStyle(() => {
    const fator = progresso
      ? interpolate(Math.abs(progresso.value - indice), [0, 1], [1, 0], Extrapolation.CLAMP)
      : discreto.value;
    return {
      width: interpolate(fator, [0, 1], [6, 18], Extrapolation.CLAMP),
      backgroundColor: interpolateColor(fator, [0, 1], [C.surface.track, C.accent.default]),
    };
  });

  return <Animated.View style={[styles.ponto, estilo]} />;
}

const styles = StyleSheet.create({
  planoWrap: {
    flex: 1,
    maxWidth: 140,
  },
  plano: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[4],
    paddingHorizontal: space[6],
  },
  planoPressed: {
    transform: [{ scale: 0.97 }],
  },
  preco: { fontSize: 20, lineHeight: 26 },
  faixaDaEtiqueta: { position: 'absolute', top: -13, left: -space[24], right: -space[24], alignItems: 'center' },
  etiqueta: {
    backgroundColor: C.accent.default,
    borderRadius: radius.full,
    paddingHorizontal: space[8],
    paddingVertical: 3,
  },
  textoDaEtiqueta: { color: C.accent.on, fontSize: 11, lineHeight: 14 },
  indicador: { flexDirection: 'row', alignItems: 'center', gap: space[6] },
  ponto: { height: 6, borderRadius: 3 },
});
