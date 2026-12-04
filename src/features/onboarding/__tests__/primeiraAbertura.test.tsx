import { AppState } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Redirect, router, Stack } from 'expo-router';

import Inicio from '@/app/index';
import Layout03 from '@/app/onboarding-03/_layout';
import Avisos03 from '@/app/onboarding-03/avisos';
import Plus03 from '@/app/onboarding-03/plus';
import LayoutV2 from '@/app/onboarding-v2/_layout';
import LayoutAnterior from '@/app/onboarding/_layout';
import { useTemVooEncerrado } from '@/data/historico/useHistorico';
import { useAjustes } from '@/data/preferencias/ajustes';
import { useOnboarding } from '@/data/preferencias/onboarding';
import { useSessaoEmAndamento } from '@/data/sessoes/useSessaoEmAndamento';
import { TelaInicio } from '@/features/inicio/TelaInicio';
import { TelaPrimeiraClasse } from '@/features/primeira-classe/TelaPrimeiraClasse';
import { alarmeExatoPermitido, pedirAlarmeExato, pedirPermissaoDeNotificacoes } from '@/services/avisos';

import { concluirOnboarding } from '../concluirOnboarding';
import { TelaAvisos } from '../TelaAvisos';

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]),
  Redirect: jest.fn(() => null),
  Stack: jest.fn(() => null),
  router: { dismissTo: jest.fn(), push: jest.fn() },
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: { getItemSync: jest.fn(), setItemSync: jest.fn() } }));
jest.mock('@/config/env', () => ({ mostrarFerramentasDev: false }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/ds', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ds/tokens'),
    Text,
    Icon: () => null,
    Button: ({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) => (
      <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}><Text>{label}</Text></Pressable>
    ),
  };
});
jest.mock('@/data/historico/useHistorico', () => ({ useTemVooEncerrado: jest.fn() }));
jest.mock('@/data/sessoes/useSessaoEmAndamento', () => ({ useSessaoEmAndamento: jest.fn() }));
jest.mock('@/features/inicio/TelaInicio', () => ({ TelaInicio: jest.fn(() => null) }));
jest.mock('@/features/primeira-classe/TelaPrimeiraClasse', () => ({ TelaPrimeiraClasse: jest.fn(() => null) }));
jest.mock('@/services/avisos', () => ({
  alarmeExatoPermitido: jest.fn().mockResolvedValue(false),
  pedirAlarmeExato: jest.fn().mockResolvedValue(true),
  pedirPermissaoDeNotificacoes: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useOnboarding.setState(useOnboarding.getInitialState());
  useAjustes.setState(useAjustes.getInitialState());
  jest.mocked(useTemVooEncerrado).mockReturnValue({ data: false, isPending: false } as unknown as ReturnType<typeof useTemVooEncerrado>);
  jest.mocked(useSessaoEmAndamento).mockReturnValue({ data: null, isPending: false } as ReturnType<typeof useSessaoEmAndamento>);
});

it('abre o Onboarding 03 em um perfil novo e vai ao Início após usar o atalho', async () => {
  await render(<Inicio />);
  expect(Redirect).toHaveBeenCalledWith(expect.objectContaining({ href: '/onboarding-03' }), undefined);
  expect(TelaInicio).not.toHaveBeenCalled();

  await act(() => concluirOnboarding());
  expect(router.dismissTo).toHaveBeenCalledWith('/');
  expect(useOnboarding.getState()).toMatchObject({ concluido: true, avisoDoPrimeiroVooVisto: false });
  expect(TelaInicio).toHaveBeenCalled();
});

it('leva direto ao Início se houver um voo em andamento', async () => {
  jest.mocked(useSessaoEmAndamento).mockReturnValue({ data: { id: 'voo' }, isPending: false } as ReturnType<typeof useSessaoEmAndamento>);
  await render(<Inicio />);

  expect(Redirect).not.toHaveBeenCalled();
  expect(TelaInicio).toHaveBeenCalled();
  expect(useOnboarding.getState().concluido).toBe(true);
});

it('abre somente a versão atual em produção', async () => {
  await render(<Layout03 />);
  expect(Stack).toHaveBeenCalledTimes(1);
  expect(Redirect).not.toHaveBeenCalled();

  await render(<LayoutV2 />);
  await render(<LayoutAnterior />);
  expect(Redirect).toHaveBeenCalledTimes(2);
  expect(Redirect).toHaveBeenLastCalledWith(expect.objectContaining({ href: '/' }), undefined);
  expect(Stack).toHaveBeenCalledTimes(1);
});

it('dispensa a permissão sem mudar os avisos e conclui a introdução pelo X do Plus', async () => {
  await render(<Avisos03 />);
  await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }));
  expect(pedirPermissaoDeNotificacoes).not.toHaveBeenCalled();
  expect(pedirAlarmeExato).not.toHaveBeenCalled();
  expect(useOnboarding.getState()).toMatchObject({ concluido: false, avisoDoPrimeiroVooVisto: true });
  expect(useAjustes.getState().avisoDePouso).toBe(true);
  expect(router.push).toHaveBeenCalledWith('/onboarding-03/plus');

  await render(<Plus03 />);
  const plus = jest.mocked(TelaPrimeiraClasse).mock.lastCall?.[0];
  await act(() => plus?.onFechar?.());
  expect(router.dismissTo).toHaveBeenCalledWith('/');
  expect(useOnboarding.getState()).toMatchObject({ concluido: true, avisoDoPrimeiroVooVisto: true });
});

it.each([true, false])('pede só a permissão do celular e segue com resultado %s', async (permitido) => {
  useAjustes.getState().mudar({ avisoDePouso: !permitido, somDoServico: false });
  jest.mocked(pedirPermissaoDeNotificacoes).mockResolvedValueOnce(permitido);
  await render(<Avisos03 />);

  expect(screen.getByText('Permitir notificações no celular?')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Permitir notificações' }));
  expect(pedirPermissaoDeNotificacoes).toHaveBeenCalledTimes(1);
  expect(alarmeExatoPermitido).not.toHaveBeenCalled();
  expect(pedirAlarmeExato).not.toHaveBeenCalled();
  expect(useAjustes.getState()).toMatchObject({ avisoDePouso: !permitido, somDoServico: false });
  expect(router.push).toHaveBeenCalledWith('/onboarding-03/plus');
});

it('mantém a permissão de alarmes e o aviso de pouso no fluxo anterior', async () => {
  useAjustes.getState().mudar({ avisoDePouso: false });
  jest.mocked(pedirPermissaoDeNotificacoes).mockResolvedValueOnce(true);
  await render(<TelaAvisos />);

  await fireEvent.press(screen.getByRole('button', { name: 'Ativar avisos' }));
  expect(pedirAlarmeExato).toHaveBeenCalledTimes(1);
  expect(useAjustes.getState().avisoDePouso).toBe(true);
  expect(router.push).toHaveBeenCalledWith('/onboarding/janela');
});

it('reabre a cabine para concluir um voo cujo horário passou com o app fechado', async () => {
  const anterior = AppState.currentState;
  try {
    AppState.currentState = 'active';
    jest.mocked(useSessaoEmAndamento).mockReturnValue({
      data: { id: 'vencido', pousoPrevistoEm: Date.now() - 1000 }, isPending: false,
    } as ReturnType<typeof useSessaoEmAndamento>);
    await render(<Inicio />);
    expect(router.push).toHaveBeenCalledWith('/voo/em-voo');
  } finally { AppState.currentState = anterior; }
});
