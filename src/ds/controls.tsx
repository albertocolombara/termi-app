/** Controles de seleção e entrada (Figma: seção 07 · Seleção e entrada). */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  UIManager,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
  type ViewProps,
} from 'react-native';
import Animated, { cubicBezier, interpolate, interpolateColor, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import NativeSlider from '@react-native-community/slider';
import { t } from '@/i18n';
import { haptic } from './haptics';
import { Icon, type IconName } from './Icon';
import { motion, useStateProgress } from './motion';
import { Text } from './Text';
import { color as C, hitSlop, radius, space, typography } from './tokens';

const CHIP_PRESS_TRANSITION = {
  transform: [{ scale: 1 }],
  transitionProperty: 'transform',
  transitionDuration: 120,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as const;

// ───────── Chip ─────────
export type ChipProps = {
  label: string;
  selected?: boolean;
  /** large = 36 px (filtros de região); small = 32 px (categorias em sheet). */
  size?: 'large' | 'small';
  leading?: React.ReactNode;
  /** Elemento opcional à direita do rótulo (ex.: selo `<Plus tamanho="pequeno" />`). */
  trailing?: React.ReactNode;
  /** Quando informado, o chip abre um menu e tem alvo de toque de 48 dp. */
  expanded?: boolean;
  onPress?: () => void;
};

/** Filtro/categoria de seleção única (v4 Clean: selecionado = surface.strong + branco; não selecionado = outline pill). */
export function Chip({ label, selected, size = 'large', leading, trailing, expanded, onPress }: ChipProps) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const abreMenu = expanded !== undefined;
  const ativo = !!selected || !!expanded;
  const p = useStateProgress(ativo);
  const fundo = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.get(), [0, 1], ['transparent', C.surface.strong]),
    borderColor: interpolateColor(p.get(), [0, 1], [C.border.pillOutline, 'transparent']),
  }));
  const texto = useAnimatedStyle(() => ({
    color: interpolateColor(p.get(), [0, 1], [C.text.tertiary, C.text.primary]),
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={abreMenu ? label : undefined}
      accessibilityState={{ selected: !!selected, expanded }}
      pressRetentionOffset={16}
      onPress={() => {
        haptic.selecao();
        onPress?.();
      }}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[styles.chipHit, abreMenu && styles.chipAcionador]}
    >
      <Animated.View style={[styles.chip, CHIP_PRESS_TRANSITION, !reduced && pressed && styles.chipPressed, size === 'large' ? styles.chipLarge : styles.chipSmall, fundo]}>
        {leading}
        <Animated.Text
          numberOfLines={abreMenu ? 1 : undefined}
          style={[typography[selected ? 'Label/Medium 14' : 'Body/Small 13'], { fontSize: 12.5, lineHeight: 16 }, abreMenu && styles.chipRotulo, texto]}
        >
          {label}
        </Animated.Text>
        {trailing}
      </Animated.View>
    </Pressable>
  );
}

// ───────── Categoria / Filtro ─────────
export type CategoriaFiltroProps = { label: string; icon: IconName; selected?: boolean; onPress?: () => void };

/**
 * Filtro de categoria (Figma: "Categoria / Filtro"). Chip de 32 num alvo de 48.
 * Selecionado: fundo accent/subtle, contorno amarelo e a marca de confirmação no lugar do ícone (não depende só da cor).
 */
export function CategoriaFiltro({ label, icon, selected, onPress }: CategoriaFiltroProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={() => {
        haptic.selecao();
        onPress?.();
      }}
      // Alvo de 48: 32 do chip + 4 de margem + 4 de hitSlop em cima e embaixo. A margem curta deixa o
      // espaço entre as linhas igual ao espaço entre os chips (8), como pediu o Alberto (20/11/2026).
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chipHit, pressed && { opacity: 0.8 }]}
    >
      <View style={[styles.categoria, selected ? styles.categoriaSelecionada : styles.categoriaPadrao]}>
        {/* Selecionado: a marca de confirmação entra no lugar do ícone da categoria (Figma v3). */}
        <Icon name={selected ? 'confirmacao' : icon} />
        <Text variant="Label/Medium 14">{label}</Text>
      </View>
    </Pressable>
  );
}

// ───────── Segmented control ─────────
export type Segment<T extends string> = { value: T; label: string; icon?: IconName };

/**
 * Alterna entre vistas (ex.: Janela / Globo). Superfície translúcida para ficar sobre a vista do voo.
 * O indicador do segmento ativo desliza até o segmento tocado (200 ms, MD3).
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  compact,
  accessibilityLabel,
}: {
  segments: Segment<T>[];
  value: T;
  onChange: (v: T) => void;
  compact?: 'row' | 'grid';
  accessibilityLabel?: string;
}) {
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const ativo = compact ? undefined : layouts[value];
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const primeiraVez = useRef(true);

  useEffect(() => {
    if (!ativo) return;
    if (primeiraVez.current) {
      // Posição inicial sem animação.
      x.set(ativo.x);
      w.set(ativo.width);
      primeiraVez.current = false;
      return;
    }
    const cfg = { duration: 240, easing: motion.easing.easeInOut, reduceMotion: ReduceMotion.System } as const;
    x.set(withTiming(ativo.x, cfg));
    w.set(withTiming(ativo.width, cfg));
  }, [ativo, x, w]);

  const indicador = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], width: w.get() }));

  return (
    <View
      style={[styles.segmented, compact && styles.segmentedCompact, compact === 'grid' && styles.segmentedGrid]}
      accessibilityRole={compact ? 'radiogroup' : 'tablist'}
      accessibilityLabel={accessibilityLabel}
    >
      {ativo ? <Animated.View pointerEvents="none" style={[styles.segmentIndicator, indicador]} /> : null}
      {segments.map((s) => (
        <SegmentItem
          key={s.value}
          segment={s}
          active={s.value === value}
          compact={compact}
          onPress={() => onChange(s.value)}
          onLayout={compact ? undefined : (e: LayoutChangeEvent) => {
            const { x: lx, width } = e.nativeEvent.layout;
            setLayouts((l) => (l[s.value]?.x === lx && l[s.value]?.width === width ? l : { ...l, [s.value]: { x: lx, width } }));
          }}
        />
      ))}
    </View>
  );
}

function SegmentItem<T extends string>({
  segment,
  active,
  compact,
  onPress,
  onLayout,
}: {
  segment: Segment<T>;
  active: boolean;
  compact?: 'row' | 'grid';
  onPress: () => void;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  const p = useStateProgress(active);
  const texto = useAnimatedStyle(() => ({
    color: interpolateColor(p.value, [0, 1], [C.text.secondary, compact ? C.text.accent : C.text.primary]),
  }));
  return (
    <Pressable
      accessibilityRole={compact ? 'radio' : 'tab'}
      accessibilityState={compact ? { checked: active } : { selected: active }}
      onPress={() => {
        haptic.selecao();
        onPress?.();
      }}
      onLayout={onLayout}
      style={[styles.segment, compact && styles.segmentCompact, compact === 'grid' && styles.segmentGrid, compact && active && styles.segmentCompactActive]}
    >
      {segment.icon ? <Icon name={segment.icon} size={16} color={active ? C.accent.default : C.text.secondary} /> : null}
      <Animated.Text style={[typography[compact ? 'Caption/Medium 12' : 'Body/Medium 14'], compact && styles.segmentCompactLabel, texto]}>
        {segment.label}
      </Animated.Text>
    </Pressable>
  );
}

// ───────── Radio ─────────
/** O anel engrossa do contorno até o centro ao selecionar (200 ms, MD3). */
export function Radio({ selected }: { selected?: boolean }) {
  const p = useStateProgress(!!selected);
  const anel = useAnimatedStyle(() => ({
    borderWidth: interpolate(p.value, [0, 1], [2, 7]),
    borderColor: interpolateColor(p.value, [0, 1], [C.border.control, C.border.accent]),
  }));
  return <Animated.View style={[styles.radio, anel]} />;
}

// ───────── Checkbox ─────────
/** Preenche e mostra o check crescendo do centro (200 ms, MD3). */
export function Checkbox({ checked }: { checked?: boolean }) {
  const p = useStateProgress(!!checked);
  const fundo = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], ['transparent', C.accent.default]),
  }));
  const check = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: interpolate(p.value, [0, 1], [0.6, 1]) }] }));
  return (
    <Animated.View style={[styles.checkbox, fundo]}>
      <Animated.View style={check}>
        <Svg width={18} height={18} viewBox="0 0 18 18">
          <Path d="M4 9.5 7.5 13 14 5.5" stroke={C.accent.on} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Tarefa da "bagagem de mão": checkbox + rótulo. A linha inteira é o alvo (mín. 48), toque alterna.
 * Com `onRemove`, segurar a linha remove a tarefa (também como ação de acessibilidade `removeLabel`).
 */
export function CheckboxItem({
  label,
  checked,
  onChange,
  onRemove,
  removeLabel,
}: {
  label: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!checked }}
      accessibilityActions={onRemove ? [{ name: 'delete', label: removeLabel ?? 'Remover' }] : undefined}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onRemove?.()}
      onPress={() => {
        haptic.selecao();
        onChange?.(!checked);
      }}
      onLongPress={onRemove}
      style={({ pressed }) => [styles.checkItem, pressed && { opacity: 0.8 }]}
    >
      <Checkbox checked={checked} />
      <Text variant="Body/Large 16" style={checked && styles.done}>
        {label}
      </Text>
    </Pressable>
  );
}

// ───────── Toggle ─────────
const TOGGLE_CURSO = 48 - 3 * 2 - 22; // largura − padding − bolinha

/** A bolinha desliza e o trilho muda de cor juntos (300 ms, MD3). */
export function Toggle({ value, onChange }: { value: boolean; onChange?: (v: boolean) => void }) {
  const p = useStateProgress(value, motion.duration.medium2);
  const trilho = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [C.surface.track, C.accent.default]),
  }));
  const bolinha = useAnimatedStyle(() => ({
    transform: [{ translateX: p.value * TOGGLE_CURSO }],
    backgroundColor: interpolateColor(p.value, [0, 1], [C.surface.inverse, C.accent.on]),
  }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      hitSlop={hitSlop}
      onPress={() => {
        haptic.selecao();
        onChange?.(!value);
      }}
    >
      <Animated.View style={[styles.toggle, trilho]}>
        <Animated.View style={[styles.knob, bolinha]} />
      </Animated.View>
    </Pressable>
  );
}

/** Configuração com título, descrição e interruptor. */
export function ToggleRow({
  title,
  description,
  value,
  onChange,
}: {
  title: string;
  description?: string;
  value: boolean;
  onChange?: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.texts}>
        <Text variant="Body/Large Medium 16">{title}</Text>
        {description ? (
          <Text variant="Body/Small 13" tone="muted">
            {description}
          </Text>
        ) : null}
      </View>
      <Toggle value={value} onChange={onChange} />
    </View>
  );
}

// ───────── Slider ─────────
export type SliderProps = {
  label?: string;
  /** 0 a 1. */
  value: number;
  onChange?: (v: number) => void;
  format?: (v: number) => string;
  /** Cor da borda do controle; deve ser a cor do fundo onde o slider está (padrão: bg/sheet). */
  surface?: string;
  /** Estado silenciado/inativo: usa preenchimento neutro em vez do destaque âmbar. */
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Slider({ label, value, onChange, format, muted, style }: SliderProps) {
  const [width, setWidth] = useState(0);
  const [leitorAtivo, setLeitorAtivo] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let aceitarConsultaInicial = true;
    const inscricao = AccessibilityInfo.addEventListener('screenReaderChanged', (ativo) => {
      aceitarConsultaInicial = false;
      setLeitorAtivo(ativo);
    });
    AccessibilityInfo.isScreenReaderEnabled().then((ativo) => {
      if (aceitarConsultaInicial) setLeitorAtivo(ativo);
    });
    return () => {
      aceitarConsultaInicial = false;
      inscricao.remove();
    };
  }, []);
  const trilhoNativo = leitorAtivo && UIManager.hasViewManagerConfig('RNCSlider');
  const mostrarBotoes = Platform.OS !== 'android' || leitorAtivo;

  // Recriado quando a largura ou o callback mudam; o sistema de toque usa sempre os handlers atuais.
  const pan = useMemo(() => {
    const emit = (x: number) => {
      if (width) onChange?.(Math.min(1, Math.max(0, x / width)));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => emit(e.nativeEvent.locationX),
      onPanResponderMove: (e) => emit(e.nativeEvent.locationX),
    });
  }, [width, onChange]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const v = Math.min(1, Math.max(0, value));
  const preenchido = width * v;
  const percentual = Math.round(v * 100);
  const valorExibido = format ? format(v) : `${percentual}%`;
  const ajustar = (passo: number) => onChange?.(Math.max(0, Math.min(100, percentual + passo)) / 100);
  const botao = (aumentar: boolean) => {
    const desativado = !onChange || (aumentar ? v === 1 : v === 0);
    return (
      <Pressable
        accessible
        accessibilityRole="button"
        accessibilityLabel={t(aumentar ? 'comum.aumentarControle' : 'comum.diminuirControle', { controle: label ?? t('sons.volume') })}
        accessibilityValue={{ text: valorExibido }}
        accessibilityState={{ disabled: desativado }}
        disabled={desativado}
        onPress={() => ajustar(aumentar ? 5 : -5)}
        style={styles.sliderStep}
      >
        <Text variant="Body/Large Medium 16" tone={desativado ? 'muted' : 'primary'}>{aumentar ? '+' : '−'}</Text>
      </Pressable>
    );
  };

  const gestosDoTrilho: ViewProps = trilhoNativo ? { importantForAccessibility: 'no' } : {
    accessible: true,
    focusable: true,
    accessibilityRole: 'adjustable',
    accessibilityLabel: label,
    accessibilityHint: t('comum.gestoDoSlider'),
    accessibilityValue: format
      ? { min: 0, max: 100, now: percentual, text: valorExibido }
      : { min: 0, max: 100, now: percentual },
    accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
    onAccessibilityAction: ({ nativeEvent: { actionName } }) => {
      if (actionName === 'increment') ajustar(5);
      if (actionName === 'decrement') ajustar(-5);
    },
    ...pan.panHandlers,
  };

  return (
    <View style={[styles.slider, style]}>
      {label ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text variant="Caption/Regular 12" tone="tertiary">{label}</Text>
        </View>
      ) : null}
      <View style={styles.sliderRow}>
        {mostrarBotoes && botao(false)}
        <View
          onLayout={onLayout}
          style={styles.sliderHit}
          {...gestosDoTrilho}
        >
          <View pointerEvents="none" style={[styles.fill, (muted || v === 0) && styles.fillMuted, { width: preenchido }]}>
            {preenchido >= 18 ? <View style={[styles.thumb, (muted || v === 0) && styles.thumbMuted]} /> : null}
          </View>
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.sliderPct}>
            <Text variant="Caption/Medium 12" tone={muted || v === 0 ? 'tertiary' : 'primary'}>
              {valorExibido}
            </Text>
          </View>
          {trilhoNativo ? (
            <NativeSlider
              accessibilityLabel={label}
              accessibilityHint={t('comum.gestoDoSlider')}
              disabled={!onChange}
              minimumValue={0}
              maximumValue={100}
              value={percentual}
              step={1}
              onValueChange={(novo) => onChange?.(novo / 100)}
              minimumTrackTintColor="transparent"
              maximumTrackTintColor="transparent"
              thumbTintColor="transparent"
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </View>
        {mostrarBotoes && botao(true)}
      </View>
    </View>
  );
}

// ───────── Text field ─────────
export function TextField({ style, ...rest }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={C.text.tertiary}
      selectionColor={C.accent.default}
      cursorColor={C.accent.default}
      // Sem isso o Android desenha uma linha embaixo de todo campo de texto.
      underlineColorAndroid="transparent"
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        rest.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        rest.onBlur?.(e);
      }}
      style={[styles.field, focused && { borderColor: C.border.accent }, style]}
    />
  );
}

const styles = StyleSheet.create({
  chipHit: { alignSelf: 'flex-start' },
  chipAcionador: { minHeight: space[48], maxWidth: '100%', justifyContent: 'center' },
  chipRotulo: { flexShrink: 1 },
  categoria: {
    height: 32,
    marginVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[6],
    paddingLeft: space[10],
    paddingRight: space[12],
    borderRadius: radius.full,
    borderWidth: 1,
  },
  categoriaPadrao: { borderColor: C.border.pillOutline },
  categoriaSelecionada: { borderColor: C.border.accent, backgroundColor: C.accent.container },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space[6], borderRadius: radius.full, borderWidth: 1 },
  chipPressed: { transform: [{ scale: 0.97 }] },
  chipLarge: { paddingVertical: 8, paddingHorizontal: space[14] },
  chipSmall: { paddingVertical: 6, paddingHorizontal: space[12] },
  segmented: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    padding: 3,
    backgroundColor: C.surface.strong,
    borderRadius: radius.full,
  },
  segmentedCompact: { alignSelf: 'stretch', gap: space[4], padding: space[4], borderRadius: radius.xl, backgroundColor: C.surface.sheetOption },
  segmentedGrid: { flexWrap: 'wrap' },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[6],
    paddingVertical: space[6],
    paddingHorizontal: space[14],
    borderRadius: radius.full,
  },
  segmentCompact: {
    flex: 1,
    minWidth: 0,
    minHeight: space[48],
    paddingHorizontal: space[4],
    justifyContent: 'center',
    borderRadius: radius.tile,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  segmentGrid: { flexBasis: '48%' },
  segmentCompactActive: { backgroundColor: C.accent.container, borderColor: C.plus.borda },
  segmentCompactLabel: { flexShrink: 1, textAlign: 'center' },
  segmentIndicator: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 0,
    backgroundColor: C.surface.sunken,
    borderColor: C.border.subtle,
    borderWidth: 1,
    borderRadius: radius.full,
  },
  radio: { width: 22, height: 22, borderRadius: 11 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.border.control,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: space[10], minHeight: 48 },
  done: { color: C.text.tertiary, textDecorationLine: 'line-through' },
  toggle: { width: 48, height: 28, borderRadius: radius.full, padding: 3, flexDirection: 'row', alignItems: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space[16] },
  texts: { flex: 1, gap: space[2] },
  slider: { gap: space[8] },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  sliderStep: { width: 48, height: 48, borderRadius: radius.cta, backgroundColor: C.surface.card, alignItems: 'center', justifyContent: 'center' },
  sliderHit: {
    flex: 1,
    height: 48,
    borderRadius: radius.cta,
    backgroundColor: C.surface.card,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 198, 41, 0.24)',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  fillMuted: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  thumb: {
    width: 3,
    height: 18,
    borderRadius: 2,
    backgroundColor: C.accent.default,
  },
  thumbMuted: {
    backgroundColor: C.text.muted,
  },
  sliderPct: {
    position: 'absolute',
    right: 14,
  },
  field: {
    ...typography['Body/Large 16'],
    color: C.text.primary,
    backgroundColor: C.surface.sunken,
    borderWidth: 1,
    borderColor: C.border.subtle,
    borderRadius: radius.cta,
    minHeight: 56,
    paddingHorizontal: space[16],
    paddingVertical: space[12],
  },
});
