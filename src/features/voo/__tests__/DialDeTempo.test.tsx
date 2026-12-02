import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { DialDeTempo } from '../DialDeTempo';

const mockRive = { setBoolean: jest.fn(), setNumber: jest.fn(), trigger: jest.fn() };
let mockGirar: (ponto: { x: number; y: number }) => void;

jest.mock('../../../../assets/rive/termi.riv', () => 1);
jest.mock('rive-react-native', () => ({
  __esModule: true,
  default: () => null,
  Fit: { Contain: 'contain' },
  AutoBind: jest.fn(),
  useRive: () => [undefined, mockRive],
}));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: jest.fn(() => false) }));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: jest.requireActual('react-native').View,
  usePanGesture: (gesto: { onUpdate: typeof mockGirar }) => { mockGirar = gesto.onUpdate; },
  useTapGesture: jest.fn(),
  useExclusiveGestures: jest.fn(),
}));
jest.mock('@/ds', () => ({
  ...jest.requireActual('@/ds/tokens'),
  Text: jest.requireActual('react-native').Text,
  Plus: () => null,
  haptic: { selecao: jest.fn() },
}));
jest.mock('@/i18n', () => ({ t: (chave: string) => chave }));

function Seletor() {
  const [minutos, setMinutos] = useState(15);
  return <DialDeTempo minutos={minutos} tamanho={179} classe="economica" barras={[]} onChange={setMinutos} onToqueNoCentro={jest.fn()} />;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

it('faz os olhos seguirem o botão nos quatro lados ao girar um dial redimensionado', async () => {
  await render(<Seletor />);
  // Um toque logo depois de cada lateral escolhe o passo seguinte de 5 min.
  for (const [x, y, horizontal, vertical] of [
    [89.5, 29, 0, -11.44], [150, 90, 16.70, 0.51],
    [89.5, 150, 0, 11.44], [29, 89, -16.70, -0.51],
  ]) {
    await act(() => mockGirar({ x, y }));
    const chamadas = mockRive.setNumber.mock.calls.slice(-2);
    expect(chamadas[0][0]).toBe('olharX');
    expect(chamadas[0][1]).toBeCloseTo(horizontal, 1);
    expect(chamadas[1][0]).toBe('olharY');
    expect(chamadas[1][1]).toBeCloseTo(vertical, 1);
  }
});

it('mantém o seletor ajustável e o Termi estático com movimento reduzido', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true);
  await render(<Seletor />);
  const controle = screen.getByRole('adjustable');
  await fireEvent(controle, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
  expect(controle.props.accessibilityValue.text).toBe('~20 min');
  expect(mockRive.setNumber).not.toHaveBeenCalled();
});
