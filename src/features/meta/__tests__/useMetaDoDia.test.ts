import { act, renderHook } from '@testing-library/react-native';

import { useOnboarding } from '@/data/preferencias/onboarding';
import { useMetaDoDia } from '../useMetaDoDia';

const mockFimDoVoo = new Date(2026, 11, 31, 22).getTime();
jest.mock('expo-sqlite/kv-store', () => ({ Storage: { getItemSync: () => null, setItemSync: jest.fn() } }));
jest.mock('@/data/historico/useHistorico', () => ({
  useVoosEncerrados: () => ({ isSuccess: true, data: [{ encerrouEm: mockFimDoVoo, minutosFoco: 77 }] }),
}));
jest.mock('@/data/meta/useMetaDiaria', () => ({ useResgateDoDia: () => ({ isSuccess: true, data: null }) }));

it('troca a meta à meia-noite com a tela aberta e permite editar antes do próximo voo', async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
  useOnboarding.getState().mudar({ metaDiariaH: 2 });
  try {
    const { result, unmount } = await renderHook(() => useMetaDoDia());
    await act(() => { result.current.salvarMeta(1); });
    expect(result.current).toMatchObject({ minutosHoje: 77, metaDoDia: 2, metaDiariaH: 1, metaAlcancada: false });
    await act(() => { jest.advanceTimersByTime(1000); });
    expect(result.current).toMatchObject({ minutosHoje: 0, metaDoDia: 1, metaDiariaH: 1, dia: '2027-01-01' });
    await act(() => { result.current.salvarMeta(4); });
    expect(result.current.metaDoDia).toBe(4);
    await unmount();
  } finally {
    jest.useRealTimers();
  }
});
