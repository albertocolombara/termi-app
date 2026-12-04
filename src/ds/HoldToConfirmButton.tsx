/**
 * Botão destrutivo com confirmação por "segurar" (Keep holding / Hold-to-confirm).
 *
 * Princípios de movimento (Emil Design Eng):
 * - Assimetria de tempo: segurar preenche linearmente em 1,5s (deliberado); soltar antes volta
 *   em 200ms ease-out (imediato).
 * - 100% UI thread via `transform` (`translateX` + `scale`) sem animar `width`.
 * - Se o usuário só der um toque rápido, mostra uma dica breve ("Segure para confirmar") para
 *   nunca parecer que o botão está quebrado.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from './haptics';
import { Icon, type IconName } from './Icon';
import { motion } from './motion';
import { Text } from './Text';
import { color as C, radius, space } from './tokens';

const HOLD_DURATION_MS = 1500;
const RELEASE_DURATION_MS = 200;

export type HoldToConfirmButtonProps = {
  label: string;
  /** Rótulo exibido enquanto o usuário mantém pressionado (ou ao tocar rápido). */
  holdingLabel: string;
  /** Ícone opcional à esquerda do rótulo. */
  icon?: IconName;
  /** Duração necessária para confirmar (padrão 1500 ms). */
  durationMs?: number;
  loading?: boolean;
  loadingLabel?: string;
  disabled?: boolean;
  onConfirm: () => void;
  style?: StyleProp<ViewStyle>;
};

export function HoldToConfirmButton({
  label,
  holdingLabel,
  icon,
  durationMs = HOLD_DURATION_MS,
  loading,
  loadingLabel,
  disabled,
  onConfirm,
  style,
}: HoldToConfirmButtonProps) {
  const reduced = useReducedMotion();
  const [segurando, setSegurando] = useState(false);
  const [mostrarDica, setMostrarDica] = useState(false);
  const [largura, setLargura] = useState(0);

  const progresso = useSharedValue(0);
  const escala = useSharedValue(1);
  const inicioToque = useRef(0);
  const confirmou = useRef(false);
  const pressionado = useRef(false);
  const dicaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isDisabled = !!disabled || !!loading;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') pressionado.current = false;
    });
    return () => {
      pressionado.current = false;
      sub.remove();
      if (dicaTimer.current) clearTimeout(dicaTimer.current);
    };
  }, []);

  const concluir = () => {
    if (isDisabled || !pressionado.current || confirmou.current) return;
    confirmou.current = true;
    setSegurando(false);
    setMostrarDica(false);
    haptic.alerta();
    escala.set(withTiming(1, { duration: 140, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
    onConfirm();
  };

  const onPressIn = () => {
    if (isDisabled) return;
    if (dicaTimer.current) {
      clearTimeout(dicaTimer.current);
      dicaTimer.current = null;
    }
    pressionado.current = true;
    confirmou.current = false;
    inicioToque.current = Date.now();
    setSegurando(true);
    setMostrarDica(false);
    haptic.toque();

    if (!reduced) {
      escala.set(withTiming(0.97, { duration: 120, easing: motion.easing.easeOut }));
    }

    cancelAnimation(progresso);
    if (!reduced) progresso.set(withTiming(1, { duration: durationMs, easing: Easing.linear }));
  };

  const onPressOut = () => {
    pressionado.current = false;
    setSegurando(false);
    escala.set(withTiming(1, { duration: 140, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));

    if (confirmou.current) return;

    cancelAnimation(progresso);
    progresso.set(withTiming(0, { duration: RELEASE_DURATION_MS, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));

    // Toque rápido: avisa gentilmente que precisa manter pressionado
    if (Date.now() - inicioToque.current < 450) {
      setMostrarDica(true);
      dicaTimer.current = setTimeout(() => {
        dicaTimer.current = null;
        setMostrarDica(false);
      }, 1400);
    }
  };

  const estiloBotao = useAnimatedStyle(() => ({
    transform: [{ scale: escala.get() }],
  }));

  const estiloPreenchimento = useAnimatedStyle(() => {
    const w = Math.max(1, largura);
    return {
      transform: [{ translateX: (progresso.get() - 1) * w }],
      opacity: progresso.get() > 0.005 ? 1 : 0,
    };
  });

  const textoAtual = loading ? (loadingLabel ?? label) : segurando || mostrarDica ? holdingLabel : label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={holdingLabel}
      accessibilityState={{ disabled: isDisabled, busy: !!loading }}
      pressRetentionOffset={24}
      disabled={isDisabled}
      delayLongPress={durationMs}
      onLongPress={concluir}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={style}
    >
      <Animated.View
        onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
        style={[styles.base, estiloBotao, isDisabled && styles.disabled]}
      >
        {/* Preenchimento linear da esquerda para a direita (transform only) */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.fill, estiloPreenchimento]}>
          <View style={styles.fillBorda} />
        </Animated.View>

        <View style={styles.conteudo}>
          {loading ? (
            <ActivityIndicator size="small" color={C.text.primary} />
          ) : icon ? (
            <Icon name={icon} size={16} color={C.text.primary} />
          ) : null}
          <Text variant="Button/Label Strong 16" style={styles.texto} numberOfLines={1}>
            {textoAtual}
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radius.cta,
    backgroundColor: C.status.destructiveBase,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fill: {
    backgroundColor: C.status.destructiveFill,
    alignItems: 'flex-end',
  },
  fillBorda: {
    width: 2,
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.36)',
  },
  conteudo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[8],
    paddingHorizontal: space[20],
    paddingVertical: space[14],
  },
  texto: {
    color: C.text.primary,
  },
  disabled: {
    opacity: 0.55,
  },
});
