import { useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import type { FiltroDeRegiao } from '@/domain/voos/regioes';

import { FiltrosDePartidas } from '../FiltrosDePartidas';

let mockAoFocar: (() => void) | undefined;

jest.mock('expo-router', () => ({ useFocusEffect: (aoFocar: () => void) => { mockAoFocar = aoFocar; } }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 24, left: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View, Text } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View, Text },
    cubicBezier: jest.fn(),
    Easing: { bezier: jest.fn() },
    ReduceMotion: { System: 'system' },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => true,
    useSharedValue: () => ({ set: jest.fn() }),
    withTiming: (value: unknown) => value,
  };
});
jest.mock('@/ds', () => {
  const { Text, View } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ds/controls'),
    ...jest.requireActual('@/ds/content'),
    ...jest.requireActual('@/ds/Icon'),
    ...jest.requireActual('@/ds/tokens'),
    ...jest.requireActual('@/ds/Text'),
    BottomSheet: ({ visible, title, children }: { visible: boolean; title?: string; children: ReactNode }) =>
      visible ? <View accessibilityViewIsModal><Text accessibilityRole="header">{title}</Text>{children}</View> : null,
  };
});
jest.mock('@/ds/haptics', () => ({ haptic: { selecao: jest.fn() } }));

function Cenario({ plus = false, onPaywall }: { plus?: boolean; onPaywall?: () => void }) {
  const [regiao, setRegiao] = useState<FiltroDeRegiao>('qualquer');
  const [malaAtiva, setMalaAtiva] = useState(false);
  return (
    <FiltrosDePartidas
      regioes={['qualquer', 'europa']}
      regiao={regiao}
      malaAtiva={malaAtiva}
      plus={plus}
      onRegiao={setRegiao}
      onFiltroMala={plus ? () => setMalaAtiva((ativo) => !ativo) : () => onPaywall?.()}
    />
  );
}

async function layoutDosChips() {
  await fireEvent(screen.getByRole('button', { name: 'Qualquer lugar' }).parent!, 'layout', {
    nativeEvent: { layout: { x: 16, y: 0, width: 152, height: 48 } },
  });
  await fireEvent(screen.getByRole('button', { name: 'Filtros' }).parent!, 'layout', {
    nativeEvent: { layout: { x: 176, y: 0, width: 102, height: 48 } },
  });
}

beforeEach(() => {
  mockAoFocar = undefined;
  const viewNativa = View.prototype as Pick<ComponentRef<typeof View>, 'measureInWindow'>;
  jest.spyOn(viewNativa, 'measureInWindow').mockImplementation((medir) => medir(0, 180, 380, 48));
});

afterEach(() => jest.restoreAllMocks());

it('combina a região com o filtro da mala e omite a marca para assinantes Plus', async () => {
  await render(<Cenario plus />);
  await layoutDosChips();
  expect(screen.queryByText('Plus')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Qualquer lugar' }));
  expect(screen.getByRole('radio', { name: 'Qualquer lugar', selected: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Europa' }));
  expect(screen.getByRole('button', { name: 'Europa' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Europa' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }), {
    nativeEvent: { locationX: 190, locationY: 195 },
  });
  expect(screen.queryByRole('radio', { name: 'Europa' })).toBeNull();
  expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
  const opcao = screen.getByRole('checkbox', { name: /^Faltando na mala/, checked: false });
  expect(screen.queryByText('Plus')).toBeNull();
  expect(within(opcao).getByText('Voos para países com um souvenir que você ainda não tem.')).toBeOnTheScreen();
  await fireEvent.press(opcao);
  expect(screen.queryByRole('header', { name: 'Filtros' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Europa' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Filtros', selected: true }));
  expect(screen.getByRole('checkbox', { name: /^Faltando na mala/, checked: true })).toBeOnTheScreen();
});

it('abre o paywall ao tocar na opção da Econômica e reabre Filtros na volta', async () => {
  const abrirPaywall = jest.fn();
  const tela = await render(<Cenario onPaywall={abrirPaywall} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }));
  expect(abrirPaywall).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: /^Faltando na mala Plus/ }));
  expect(abrirPaywall).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Faltando na mala')).toBeNull();

  await act(() => mockAoFocar?.());
  expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Faltando na mala Plus/ })).toBeOnTheScreen();

  await tela.rerender(<Cenario plus />);
  expect(screen.queryByText('Plus')).toBeNull();
  expect(screen.getByRole('checkbox', { name: /^Faltando na mala/, checked: false })).toBeOnTheScreen();
});
