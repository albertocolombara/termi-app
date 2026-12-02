import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { SessaoEncerrada } from '@/data/sessoes/repositorio';
import { AGORA, voo } from '@/domain/voos/__tests__/fabrica';
import { TelaPouso } from '../TelaPouso';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockSessao: Partial<SessaoEncerrada>;
jest.mock('@/data/sessoes/useSessaoEmAndamento', () => ({ useSessaoEncerrada: () => ({ data: mockSessao }) }));
jest.mock('@/data/colecao/catalogo', () => ({ useCatalogo: () => [{ pais: 'BR', tipo: 'pais', disponivelDesde: null }] }));
jest.mock('@/data/historico/useHistorico', () => ({ useVoosEncerrados: () => ({}), useContagens: () => ({}) }));
jest.mock('@/data/meta/useMetaDiaria', () => ({ useResgateDoDia: () => ({}), useResgatarMetaDiaria: () => ({}) }));
jest.mock('@/data/preferencias/onboarding', () => ({ useOnboarding: () => null }));
jest.mock('@/config/env', () => ({ mostrarFerramentasDev: false }));
jest.mock('../novoVoo', () => ({ useNovoVoo: {} }));
jest.mock('@/features/meta/FolhaMetaDiaria', () => ({ FolhaMetaDiaria: () => null }));
jest.mock('@/features/meta/FolhaAlterarMeta', () => ({ FolhaAlterarMeta: () => null }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), dismissTo: jest.fn() }, useIsFocused: () => true }));
jest.mock('../Carimbo', () => ({ Carimbo: () => null }));
jest.mock('@/ds', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ds/tokens'), Text, haptic: { sucesso: jest.fn() }, Icon: () => null, Cauda: () => null,
    LinhaTracejada: jest.requireActual('@/ds/LinhaTracejada').LinhaTracejada,
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => <Text onPress={onPress}>{label}</Text>,
  };
});

it.each([
  ['pousou', 1, 609, 37],
  ['pousou', 2, 1218, 74],
  ['pousou_antes', 1, 133, 9],
  ['pousou_antes', 2, 266, 18],
] as const)('mostra o comprovante de %s com multiplicador %i', async (resultado, multiplicador, milhas, dolares) => {
  const completo = resultado === 'pousou';
  mockSessao = {
    id: 'voo', resultado, multiplicador, milhas, dolares, milhasVoadas: completo ? 609 : 133,
    minutosFoco: completo ? 37 : 9, encerrouEm: AGORA, voo: voo(37), motivo: { foco: '', categoria: null, tarefas: [] },
  };
  await render(<TelaPouso id="voo" />);
  expect(screen.getByText(completo ? '37 min de foco · 609 mi voadas' : '9 min de foco · 133 mi voadas')).toBeTruthy();
  // O cartão mostra a distância real; o 2× do Plus aparece só como milhas de status, à parte.
  const voadas = completo ? 609 : 133;
  expect(screen.getByText('+' + voadas.toLocaleString('pt-BR'))).toBeTruthy();
  expect(screen.getByText('+$' + dolares)).toBeTruthy();
  expect(!!screen.queryByText(new RegExp(`\\+${milhas.toLocaleString('pt-BR')} milhas de status`))).toBe(multiplicador === 2);
  expect(!!screen.queryByLabelText(/Carimbo de Rio de Janeiro/)).toBe(completo);
  const loja = screen.queryByText('Ver souvenirs de Rio de Janeiro');
  expect(!!loja).toBe(completo);
  if (loja) {
    await fireEvent.press(loja);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/loja/[pais]', params: { pais: 'BR', sessao: 'voo' } });
  }
  await fireEvent.press(screen.getByText('Voltar ao início'));
  expect(router.dismissTo).toHaveBeenCalledWith('/');
});
