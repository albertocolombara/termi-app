import { fireEvent, render, screen } from '@testing-library/react-native';
import { useReducedMotion, withTiming } from 'react-native-reanimated';
import type { SessaoGravada } from '@/data/sessoes/repositorio';
import { AGORA, voo } from '@/domain/voos/__tests__/fabrica';
import { MenuPausasDoVoo } from '../MenuPausasDoVoo';

const mockSalvar = jest.fn();
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: () => void) => fn() }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: jest.requireActual('react-native').View },
  ReduceMotion: { System: 'system' },
  cubicBezier: jest.fn(),
  Easing: { bezier: jest.fn() },
  useAnimatedStyle: (style: () => object) => style(),
  useSharedValue: (initial: number) => ({ get: () => initial, set: jest.fn() }),
  useReducedMotion: jest.fn(() => false),
  withTiming: jest.fn((value: number) => value),
}));
jest.mock('@/data/sessoes/useSessaoEmAndamento', () => ({ useSalvarPausas: () => ({ mutate: mockSalvar }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/ds', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ds/tokens'), Text, Icon: () => null, Toggle: () => null,
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => <Text onPress={onPress}>{label}</Text>,
  };
});

const sessao: SessaoGravada = {
  id: 'teste', voo: voo(15), embarcouEm: AGORA, pousoPrevistoEm: AGORA + 15 * 60_000,
  tempoEscolhidoMin: 15, intervaloServico: 'desligado', pausas: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

it('permite adicionar e ajustar uma pausa em um voo de 15 minutos com o padrão desligado', async () => {
  await render(<MenuPausasDoVoo sessao={sessao} agora={AGORA} alturaRodape={40} centroDaXicara={270} emPausa={false} fechar={jest.fn()} />);
  await fireEvent.press(screen.getByRole('switch'));
  await fireEvent.press(screen.getByText('3 min'));
  expect(mockSalvar).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Salvar alterações'));
  expect(mockSalvar.mock.calls[0][0]).toEqual({
    pausas: [{ inicioMin: 6, fimMin: 9 }], validoAte: AGORA + 6 * 60_000,
  });
});

it('zera só as próximas pausas durante o serviço de bordo', async () => {
  const atual = { inicioMin: 25, fimMin: 30 };
  const longo = { ...sessao, tempoEscolhidoMin: 90, pousoPrevistoEm: AGORA + 90 * 60_000, pausas: [atual, { inicioMin: 55, fimMin: 60 }] };
  await render(<MenuPausasDoVoo sessao={longo} agora={AGORA + 26 * 60_000} alturaRodape={40} centroDaXicara={270} emPausa fechar={jest.fn()} />);
  expect(screen.queryByText('Salvar alterações')).toBeNull();
  expect(screen.getByText('Em pausa · 4:00 restantes')).toBeTruthy();
  await fireEvent.press(screen.getByText('3 min'));
  expect(screen.getByText('Salvar alterações')).toBeTruthy();
  await fireEvent.press(screen.getByText('5 min'));
  expect(screen.queryByText('Salvar alterações')).toBeNull();
  await fireEvent.press(screen.getByRole('switch'));
  await fireEvent.press(screen.getByText('Salvar alterações'));
  expect(mockSalvar.mock.calls[0][0].pausas).toEqual([atual]);
});

it('fecha pelo × e descarta a alteração ao terminar a saída', async () => {
  const fechar = jest.fn();
  await render(<MenuPausasDoVoo sessao={sessao} agora={AGORA} alturaRodape={40} centroDaXicara={270} emPausa fechar={fechar} />);
  await fireEvent.press(screen.getByRole('switch'));
  await fireEvent.press(screen.getByLabelText('Fechar'));
  expect(mockSalvar).not.toHaveBeenCalled();
  expect(fechar).not.toHaveBeenCalled();
  const saida = jest.mocked(withTiming).mock.lastCall;
  expect(saida).toEqual([0, expect.objectContaining({ duration: 150 }), expect.any(Function)]);
  saida?.[2]?.(true);
  expect(fechar).toHaveBeenCalledTimes(1);
});

it('fecha imediatamente com Reduzir movimento', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true);
  const fechar = jest.fn();
  await render(<MenuPausasDoVoo sessao={sessao} agora={AGORA} alturaRodape={40} centroDaXicara={270} emPausa={false} fechar={fechar} />);
  await fireEvent.press(screen.getByLabelText('Fechar'));
  expect(fechar).toHaveBeenCalledTimes(1);
  expect(withTiming).not.toHaveBeenCalled();
});

it('mostra a contagem e recolhe a edição quando esta é a última pausa possível', async () => {
  const curto = { ...sessao, pausas: [{ inicioMin: 6, fimMin: 9 }] };
  const props = { sessao: curto, alturaRodape: 40, centroDaXicara: 270, emPausa: true, fechar: jest.fn() };
  const tela = await render(<MenuPausasDoVoo {...props} agora={AGORA + 368_000} />);
  expect(screen.getByText('Em pausa · 2:52 restantes')).toBeTruthy();
  expect(screen.getByText('Esta é a última pausa do voo.')).toBeTruthy();
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByText('Salvar alterações')).toBeNull();
  await tela.rerender(<MenuPausasDoVoo {...props} agora={AGORA + 369_000} />);
  expect(screen.getByText('Em pausa · 2:51 restantes')).toBeTruthy();
});

it('permite voltar ao foco durante uma pausa mesmo sem pausas futuras', async () => {
  const voltar = jest.fn();
  const curto = { ...sessao, pausas: [{ inicioMin: 6, fimMin: 9 }] };
  await render(<MenuPausasDoVoo sessao={curto} agora={AGORA + 7 * 60_000} alturaRodape={40}
    centroDaXicara={270} emPausa voltarAoFoco={voltar} fechar={jest.fn()} />);
  await fireEvent.press(screen.getByText('Voltar ao foco'));
  expect(voltar).toHaveBeenCalledTimes(1);
  expect(mockSalvar).not.toHaveBeenCalled();
});
