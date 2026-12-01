import { act, render } from '@testing-library/react-native';
import { Redirect, router, Stack } from 'expo-router';

import Inicio from '@/app/index';
import Layout03 from '@/app/onboarding-03/_layout';
import Avisos03 from '@/app/onboarding-03/avisos';
import Plus03 from '@/app/onboarding-03/plus';
import LayoutV2 from '@/app/onboarding-v2/_layout';
import LayoutAnterior from '@/app/onboarding/_layout';
import { useVoosEncerrados } from '@/data/historico/useHistorico';
import { useAjustes } from '@/data/preferencias/ajustes';
import { useOnboarding } from '@/data/preferencias/onboarding';
import { useSessaoEmAndamento } from '@/data/sessoes/useSessaoEmAndamento';
import { TelaInicio } from '@/features/inicio/TelaInicio';
import { TelaPrimeiraClasse } from '@/features/primeira-classe/TelaPrimeiraClasse';

import { concluirOnboarding } from '../concluirOnboarding';
import { TelaAvisos } from '../TelaAvisos';

jest.mock('expo-router', () => ({
  Redirect: jest.fn(() => null),
  Stack: jest.fn(() => null),
  router: { dismissTo: jest.fn(), push: jest.fn() },
}));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: { getItemSync: jest.fn(), setItemSync: jest.fn() } }));
jest.mock('@/config/env', () => ({ mostrarFerramentasDev: false }));
jest.mock('@/ds', () => ({ color: { bg: { app: '#141218' } } }));
jest.mock('@/data/historico/useHistorico', () => ({ useVoosEncerrados: jest.fn() }));
jest.mock('@/data/sessoes/useSessaoEmAndamento', () => ({ useSessaoEmAndamento: jest.fn() }));
jest.mock('@/features/inicio/TelaInicio', () => ({ TelaInicio: jest.fn(() => null) }));
jest.mock('@/features/primeira-classe/TelaPrimeiraClasse', () => ({ TelaPrimeiraClasse: jest.fn(() => null) }));
jest.mock('../TelaAvisos', () => ({ TelaAvisos: jest.fn(() => null) }));

beforeEach(() => {
  jest.clearAllMocks();
  useOnboarding.setState(useOnboarding.getInitialState());
  useAjustes.setState(useAjustes.getInitialState());
  jest.mocked(useVoosEncerrados).mockReturnValue({ data: [], isPending: false } as unknown as ReturnType<typeof useVoosEncerrados>);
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

it('registra a escolha de avisos e conclui a introdução pelo X do Plus', async () => {
  await render(<Avisos03 />);
  const aviso = jest.mocked(TelaAvisos).mock.lastCall?.[0];
  await act(() => aviso?.onContinuar?.(false));
  expect(useOnboarding.getState()).toMatchObject({ concluido: false, avisoDoPrimeiroVooVisto: true });
  expect(useAjustes.getState().avisoDePouso).toBe(false);
  expect(router.push).toHaveBeenCalledWith('/onboarding-03/plus');

  await render(<Plus03 />);
  const plus = jest.mocked(TelaPrimeiraClasse).mock.lastCall?.[0];
  await act(() => plus?.onFechar?.());
  expect(router.dismissTo).toHaveBeenCalledWith('/');
  expect(useOnboarding.getState()).toMatchObject({ concluido: true, avisoDoPrimeiroVooVisto: true });
});
