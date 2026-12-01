import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useReducedMotion, withTiming } from 'react-native-reanimated';

import type { Voo } from '@/domain/voos/tipos';

import { TelaPrevia03 } from '../TelaPrevia03';
import { TelaAbertura03, TelaVooDeVerdade03 } from '../TelasDoOnboarding03';
import { VooDaPreviaProvider } from '../VooDaPrevia';

const AGORA = Date.UTC(2026, 10, 30, 15);
const origem = { lat: -8.1, lon: -34.9, cidade: 'Recife', iata: 'REC', icao: null, nome: null, pais: 'BR' };
const vooParaLisboa: Voo = {
  hex: '00aa01',
  callsign: 'TESTE01',
  companhia: null,
  companhiaNome: null,
  companhiaPais: null,
  aeronave: null,
  origem,
  destino: { ...origem, lat: 38.7, lon: -9.1, cidade: 'Lisboa', iata: 'LIS', pais: 'PT' },
  lat: 10,
  lon: -25,
  rumo: 45,
  altitudePes: 30000,
  velocidadeNos: 400,
  distanciaRestanteKm: 800,
  pousoPrevistoEm: AGORA + 60 * 60_000,
  coletadoEm: AGORA,
  regiao: 'teste',
};
let mockVoos: Voo[];
let mockAgora: number;

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useIsFocused: () => true }));
jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { bezier: () => (valor: number) => valor },
    ReduceMotion: { System: 'system' },
    useAnimatedStyle: (estilo: () => object) => estilo(),
    useReducedMotion: jest.fn(() => false),
    useSharedValue: (inicial: number) => {
      const valor = useRef(inicial);
      return { get: () => valor.current, set: (novo: number) => { valor.current = novo; } };
    },
    withTiming: jest.fn((valor: number) => valor),
  };
});
jest.mock('@/data/preferencias/onboarding', () => ({ useOnboarding: { getState: jest.fn() } }));
jest.mock('@/globo-rotas/GloboAoVivo', () => ({ GloboAoVivo: () => null }));
jest.mock('@/globo/Globo', () => ({ Globo: () => null }));
jest.mock('../TelaJanela', () => ({ JanelaDoVoo: () => null }));
jest.mock('@/features/voo/useRelogio', () => ({ useRelogio: () => ({ agora: mockAgora, ativo: true }) }));
jest.mock('../useVoosDoOnboarding', () => ({
  useVoosDoOnboarding: () => ({
    voos: mockVoos, aoVivo: mockVoos.length > 0, agora: mockAgora,
    ativo: true, consultadoEm: mockAgora, carregando: !mockVoos.length,
  }),
  destaqueDoVoo: () => null,
  usePaisagemDaJanela: () => undefined,
}));
jest.mock('../ContadorPixel', () => ({ ContadorPixel: () => null }));
jest.mock('../TelaDoOnboarding', () => {
  const { Text, View } = jest.requireActual('react-native');
  return {
    TelaDoOnboarding: ({ cta, children }: { cta: { label: string; onPress: () => void }; children: React.ReactNode }) => (
      <View><Text onPress={cta.onPress}>{cta.label}</Text>{children}</View>
    ),
  };
});
jest.mock('@/ds', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    CabecalhoDoPainel: () => null, LinhaDoPainel: ({ codigo }: { codigo: string }) => <Text>{codigo}</Text>,
    color: { accent: {}, bg: {}, border: {}, status: {}, surface: {} }, Icon: () => null, SegmentedControl: () => null,
    radius: {}, screenGutter: 16, space: { 12: 12 }, Text,
  };
});

beforeEach(() => {
  mockAgora = AGORA;
  mockVoos = [];
  jest.mocked(withTiming).mockClear();
  jest.mocked(useReducedMotion).mockReturnValue(false);
  jest.spyOn(Date, 'now').mockImplementation(() => mockAgora);
});

afterEach(() => jest.restoreAllMocks());

it('anima Partidas uma vez por visita, inclusive quando os voos somem e voltam', async () => {
  const previa = <VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>;
  const tela = await render(previa);
  expect(withTiming).not.toHaveBeenCalled();

  mockVoos = [vooParaLisboa];
  await tela.rerender(<VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>);
  expect(withTiming).toHaveBeenCalledWith(1, expect.objectContaining({ duration: 150 }));

  mockVoos = [];
  await tela.rerender(<VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>);
  mockVoos = [vooParaLisboa];
  await tela.rerender(<VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>);
  expect(screen.getByText('TESTE01')).toBeOnTheScreen();
  expect(withTiming).toHaveBeenCalledTimes(1);
});

it('mostra Partidas direto quando reduzir movimento está ativo', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true);
  mockVoos = [vooParaLisboa];
  await render(<VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>);
  expect(screen.getByText('TESTE01')).toBeOnTheScreen();
  expect(withTiming).not.toHaveBeenCalled();
});

it('fixa o voo em Partidas quando o cache chega depois de sair da abertura', async () => {
  const tela = await render(<VooDaPreviaProvider><TelaAbertura03 /></VooDaPreviaProvider>);
  await fireEvent.press(screen.getByText('Como funciona?'));
  expect(router.push).toHaveBeenCalledWith('/onboarding-03/voo-de-verdade');
  await tela.rerender(<VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>);

  mockVoos = [vooParaLisboa];
  await tela.rerender(<VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>);
  expect(screen.getByText('TESTE01')).toBeOnTheScreen();

  await tela.rerender(<VooDaPreviaProvider><TelaPrevia03 /></VooDaPreviaProvider>);
  expect(screen.getByText('TESTE01')).toBeOnTheScreen();
  expect(screen.getByText('A bordo para Lisboa')).toBeOnTheScreen();
});

it('mantém o voo escolhido na abertura mesmo se o cache mudar em Partidas', async () => {
  mockVoos = [vooParaLisboa];
  const tela = await render(<VooDaPreviaProvider><TelaAbertura03 /></VooDaPreviaProvider>);

  mockVoos = [{ ...vooParaLisboa, hex: '00aa02', callsign: 'TESTE02' }];
  await tela.rerender(<VooDaPreviaProvider><TelaVooDeVerdade03 /></VooDaPreviaProvider>);
  expect(screen.getByText('TESTE01')).toBeOnTheScreen();
  expect(screen.getByText('TESTE02')).toBeOnTheScreen();

  await tela.rerender(<VooDaPreviaProvider><TelaPrevia03 /></VooDaPreviaProvider>);
  expect(screen.getByText('TESTE01')).toBeOnTheScreen();
  expect(screen.queryByText('TESTE02')).toBeNull();
});

it('troca a contagem regressiva pelo horário previsto e mantém o voo quando esse horário passa', async () => {
  mockVoos = [vooParaLisboa];
  const tela = await render(<VooDaPreviaProvider><TelaAbertura03 /></VooDaPreviaProvider>);
  await tela.rerender(<VooDaPreviaProvider><TelaPrevia03 /></VooDaPreviaProvider>);
  expect(screen.getByText('A bordo para Lisboa')).toBeOnTheScreen();

  mockAgora = vooParaLisboa.pousoPrevistoEm;
  await tela.rerender(<VooDaPreviaProvider><TelaPrevia03 /></VooDaPreviaProvider>);
  expect(screen.getByText('TESTE01')).toBeOnTheScreen();
  expect(screen.getByText('Voo para Lisboa')).toBeOnTheScreen();
  expect(screen.getByText(/O horário previsto de pouso já passou/)).toBeOnTheScreen();
  expect(screen.getByLabelText(/Pouso previsto às/)).toBeOnTheScreen();
  expect(screen.queryByText('0 min')).toBeNull();
  expect(screen.queryByLabelText(/Pousa em 0/)).toBeNull();
});
