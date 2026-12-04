import { act, render, screen, userEvent } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { HoldToConfirmButton } from '@/ds/HoldToConfirmButton';
import { FolhaDados } from '../FolhaDados';

const mockWrite = jest.fn();
jest.mock('expo-file-system', () => ({
  Directory: { pickDirectoryAsync: async () => ({
    createFile: () => ({ name: 'backup (1).json', write: mockWrite }),
  }) },
}));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({
  withExclusiveTransactionAsync: (ler: (txn: object) => Promise<void>) => ler({ getAllAsync: async () => [] }),
}) }));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: {} }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
jest.mock('@/services/compras', () => ({ useClasse: () => 'economica' }));
jest.mock('@/services/avisos', () => ({}));
jest.mock('@/ds/haptics', () => ({ haptic: { alerta: jest.fn(), toque: jest.fn() } }));
jest.mock('@/ds/Icon', () => ({ Icon: () => null }));
jest.mock('@/ds/Text', () => ({ Text: jest.requireActual('react-native').Text }));
jest.mock('@/ds', () => {
  const { View, Text } = jest.requireActual('react-native');
  return { ...jest.requireActual('@/ds/tokens'), BottomSheet: View, Icon: () => null, Text,
    InfoBanner: ({ message }: { message: string }) => <Text>{message}</Text> };
});
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: () => void) => fn() }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true, default: { View: jest.requireActual('react-native').View },
  ReduceMotion: { System: 'system' }, Easing: { bezier: jest.fn(), linear: jest.fn() },
  useSharedValue: (v: number) => ({ get: () => v, set: jest.fn() }), useAnimatedStyle: (f: () => object) => f(),
  useReducedMotion: jest.fn(), cancelAnimation: jest.fn(),
  withTiming: (v: number, _: unknown, done?: (ok: boolean) => void) => { done?.(true); return v; },
}));

it.each([true, false])('só confirma após segurar 1,5 s, com movimento reduzido %s', async (reduzido) => {
  jest.useFakeTimers();
  try {
    jest.mocked(useReducedMotion).mockReturnValue(reduzido);
    const confirmar = jest.fn();
    const usuario = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await render(<HoldToConfirmButton label="Apagar" holdingLabel="Segure" onConfirm={confirmar} />);
    const botao = screen.getByRole('button', { name: 'Apagar' });
    await usuario.press(botao);
    await usuario.longPress(botao, { duration: 1499 });
    expect(confirmar).not.toHaveBeenCalled();
    await usuario.longPress(botao, { duration: 1600 });
    expect(confirmar).toHaveBeenCalledTimes(1);
  } finally { jest.useRealTimers(); }
});

it.each([true, false])('aguarda o arquivo antes de informar o resultado da exportação (sucesso %s)', async (sucesso) => {
  let terminar!: () => void;
  mockWrite.mockImplementationOnce(() => new Promise<void>((resolve, reject) => {
    terminar = () => sucesso ? resolve() : reject(new Error('sem espaço'));
  }));
  await render(<FolhaDados visivel onFechar={jest.fn()} />);
  // Inicia o toque sem bloquear o teste pela Promise do gravador.
  const botao = screen.getByRole('button', { name: 'Exportar meus dados' });
  await act(async () => { void botao.props.onClick?.({ currentTarget: 1, target: 1, stopPropagation: jest.fn() }); });
  const arquivo = JSON.parse(mockWrite.mock.lastCall?.[0]);
  expect(arquivo.tabelas).toMatchObject({ sessoes: [], tarefas: [], lancamentos: [] });
  expect(screen.getByText('Exportando…')).toBeTruthy();
  expect(screen.queryByText(/foi salvo na pasta/)).toBeNull();
  await act(async () => terminar());
  expect(screen.getByText(sucesso ? /backup \(1\).json foi salvo/ : /Não deu para salvar/)).toBeTruthy();
});
