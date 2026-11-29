/**
 * Skeleton loader reutilizável na UI thread (Reanimated 4).
 * Pulsa suavemente a opacidade respeitando `useReducedMotion()` (em movimento reduzido, fica estático).
 */
import { useEffect } from 'react';
import { type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { color, radius } from './tokens';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

export function Skeleton({ width, height, borderRadius = radius.md, style }: SkeletonProps) {
  const reduced = useReducedMotion();
  const opacidade = useSharedValue(reduced ? 0.7 : 0.45);

  useEffect(() => {
    if (reduced) {
      opacidade.set(0.7);
      return;
    }
    opacidade.set(
      withRepeat(
        withTiming(0.95, {
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          reduceMotion: ReduceMotion.System,
        }),
        -1,
        true,
      ),
    );
  }, [opacidade, reduced]);

  const estiloAnimado = useAnimatedStyle(() => ({
    opacity: opacidade.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: color.surface.default,
        },
        style,
        estiloAnimado,
      ]}
    />
  );
}
