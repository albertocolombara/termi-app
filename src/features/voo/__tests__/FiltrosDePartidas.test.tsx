import { useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import type { FiltroDeRegiao } from '@/domain/voos/regioes';
import { FILTROS_PLUS_INICIAIS, type FiltrosPlus } from '@/domain/voos/filtrosDePartidas';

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
    FadeIn: {
      duration: jest.fn().mockReturnThis(),
      easing: jest.fn().mockReturnThis(),
      reduceMotion: jest.fn(),
    },
    ReduceMotion: { System: 'system' },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => true,
    useSharedValue: () => ({ set: jest.fn() }),
    withTiming: (value: unknown) => value,
  };
});
jest.mock('@/ds', () => {
  const { Pressable, Text, View } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ds/controls'),
    ...jest.requireActual('@/ds/content'),
    ...jest.requireActual('@/ds/Icon'),
    ...jest.requireActual('@/ds/tokens'),
    ...jest.requireActual('@/ds/Text'),
    BottomSheet: ({ visible, title, headerRight, children, footer }: {
      visible: boolean; title?: string; headerRight?: ReactNode; children: ReactNode; footer?: ReactNode;
    }) => visible ? <View accessibilityViewIsModal><Text accessibilityRole="header">{title}</Text>{headerRight}{children}{footer}</View> : null,
    Button: ({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) => (
      <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}><Text>{label}</Text></Pressable>
    ),
  };
});
jest.mock('@/ds/haptics', () => ({ haptic: { selecao: jest.fn() } }));

function Cenario({ plus = false, passaporte = 'pronto', onPaywall, onRecarregar }: {
  plus?: boolean;
  passaporte?: 'pronto' | 'carregando' | 'erro';
  onPaywall?: () => void;
  onRecarregar?: () => void;
}) {
  const [regiao, setRegiao] = useState<FiltroDeRegiao>('qualquer');
  const [filtrosPlus, setFiltrosPlus] = useState<FiltrosPlus>(FILTROS_PLUS_INICIAIS);
  const quantidadeDeVoos = filtrosPlus.paisNovo && filtrosPlus.luz === 'noite'
    ? 0 : 11 - Number(filtrosPlus.mala) * 5 - Number(filtrosPlus.paisNovo) * 4;
  return (
    <FiltrosDePartidas
      regioes={['qualquer', 'europa']}
      regiao={regiao}
      filtrosPlus={filtrosPlus}
      quantidadeDeVoos={quantidadeDeVoos}
      passaporte={passaporte}
      plus={plus}
      onRegiao={setRegiao}
      onAlterarFiltrosPlus={(alteracoes) => setFiltrosPlus((atuais) => ({ ...atuais, ...alteracoes }))}
      onRecarregarPassaporte={() => onRecarregar?.()}
      onAbrirPlus={() => onPaywall?.()}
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
  expect(screen.getByRole('header', { name: 'Coleção' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Luz na janela' })).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'Qualquer luz', checked: true })).toBeOnTheScreen();
  const opcao = screen.getByRole('checkbox', { name: /^Faltando na mala/, checked: false });
  expect(screen.queryByText('Plus')).toBeNull();
  expect(within(opcao).getByText('Voos para países com um souvenir que você ainda não tem.')).toBeOnTheScreen();
  await fireEvent.press(opcao);
  expect(screen.getByRole('checkbox', { name: /^Faltando na mala/, checked: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Ver 6 voos' }));
  expect(screen.queryByRole('header', { name: 'Filtros' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Europa' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Filtros', selected: true }));
  expect(screen.getByRole('checkbox', { name: /^Faltando na mala/, checked: true })).toBeOnTheScreen();
});

it.each(['Faltando na mala', 'País novo no passaporte', 'Luz na janela'])('abre o paywall na Econômica por %s e reabre a folha na volta', async (rotulo) => {
  const abrirPaywall = jest.fn();
  const tela = await render(<Cenario onPaywall={abrirPaywall} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }));
  expect(abrirPaywall).not.toHaveBeenCalled();
  expect(screen.getAllByText('Plus')).toHaveLength(3);
  expect(screen.queryByRole('radio', { name: 'Qualquer luz' })).toBeNull();
  const opcaoComMarca = new RegExp(`^${rotulo} Plus`);
  await fireEvent.press(screen.getByRole('button', { name: opcaoComMarca }));
  expect(abrirPaywall).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(rotulo)).toBeNull();

  await act(() => mockAoFocar?.());
  expect(screen.getByRole('header', { name: 'Filtros' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: opcaoComMarca })).toBeOnTheScreen();

  await tela.rerender(<Cenario plus />);
  expect(screen.queryByText('Plus')).toBeNull();
  expect(screen.getByRole('checkbox', { name: /^Faltando na mala/, checked: false })).toBeOnTheScreen();
});

it('combina país novo e luz na mesma folha, atualiza a contagem e limpa a seleção', async () => {
  const aviso = 'Nenhum voo com esta combinação.';
  await render(<Cenario plus />);
  await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }));
  expect(screen.getByText(aviso, { includeHiddenElements: true })).not.toBeVisible();
  expect(screen.getByRole('button', { name: 'Limpar', disabled: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('checkbox', { name: /^País novo no passaporte/, checked: false }));
  expect(screen.getByRole('radio', { name: 'Qualquer luz', checked: true })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Ver 7 voos' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'À noite' }));
  expect(screen.getByRole('checkbox', { name: /^País novo no passaporte/, checked: true })).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'À noite', checked: true })).toBeOnTheScreen();
  expect(screen.getByText(aviso)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Voltar às partidas' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Qualquer luz' }));
  expect(screen.queryByText(aviso)).toBeNull();
  expect(screen.getByText(aviso, { includeHiddenElements: true })).not.toBeVisible();
  expect(screen.getByRole('checkbox', { name: /^País novo no passaporte/, checked: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Limpar' }));
  expect(screen.getByRole('checkbox', { name: /^País novo no passaporte/, checked: false })).toBeOnTheScreen();
  expect(screen.getByRole('radio', { name: 'Qualquer luz', checked: true })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Ver 11 voos' })).toBeOnTheScreen();
});

it('só habilita o filtro de país novo quando o passaporte está disponível', async () => {
  const recarregar = jest.fn();
  const tela = await render(<Cenario plus passaporte="carregando" />);
  await fireEvent.press(screen.getByRole('button', { name: 'Filtros' }));
  expect(screen.getByRole('button', { name: /^País novo no passaporte/, disabled: true })).toBeOnTheScreen();
  await tela.rerender(<Cenario plus passaporte="erro" onRecarregar={recarregar} />);
  await fireEvent.press(screen.getByRole('button', { name: /^País novo no passaporte/ }));
  expect(recarregar).toHaveBeenCalledTimes(1);
  await tela.rerender(<Cenario plus />);
  expect(screen.getByRole('checkbox', { name: /^País novo no passaporte/, checked: false })).toBeOnTheScreen();
});
