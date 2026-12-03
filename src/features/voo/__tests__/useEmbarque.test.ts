import { act, renderHook, waitFor } from '@testing-library/react-native';
import { baixarBlocos } from '@/data/blocos/baixarBlocos';
import { criarSessao, sessaoEmAndamento, SessaoJaEmAndamento } from '@/data/sessoes/repositorio';
import { voo } from '@/domain/voos/__tests__/fabrica';
import { useNovoVoo } from '../novoVoo';
import { useEmbarque } from '../useEmbarque';

const mockCliente = { fetchQuery: jest.fn(), getQueryData: jest.fn(), setQueryData: jest.fn(), invalidateQueries: jest.fn() };
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => mockCliente }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: { getItemSync: jest.fn(), setItemSync: jest.fn() } }));
jest.mock('@/config/env', () => ({ env: {} }));
jest.mock('@/services/compras', () => ({ useClasse: () => 'economica' }));
jest.mock('@/services/avisos', () => ({
  agendarAvisosDoVoo: jest.fn(), cancelarAvisos: jest.fn().mockResolvedValue(undefined),
  esconderNotificacaoFixa: jest.fn(), mostrarNotificacaoFixa: jest.fn(),
}));
jest.mock('@/data/blocos/baixarBlocos', () => ({ baixarBlocos: jest.fn() }));
jest.mock('@/data/nuvens/nuvens', () => ({ baixarNuvensDaRota: async () => {} }));
jest.mock('@/data/sessoes/repositorio', () => ({
  ...jest.requireActual('@/data/sessoes/repositorio'), criarSessao: jest.fn(), sessaoEmAndamento: jest.fn(),
  cancelarEmbarque: jest.fn(),
}));

const inicio = Date.now();
const v = voo(30, { pousoPrevistoEm: inicio + 30 * 60_000, coletadoEm: inicio });
const dados = { voos: [v], origem: 'ao-vivo' };
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(inicio);
  useNovoVoo.setState({ tempoMin: 30, vooEscolhido: v });
  mockCliente.fetchQuery.mockResolvedValue(dados);
  mockCliente.getQueryData.mockReturnValue(dados);
  jest.mocked(sessaoEmAndamento).mockResolvedValue(null);
  jest.mocked(criarSessao).mockResolvedValue('novo');
  jest.mocked(baixarBlocos).mockResolvedValue({ total: 10, falhas: 10, baixados: 0, jaTinha: 0, oceano: 0 });
});
afterEach(() => jest.restoreAllMocks());

it('salva o globo escolhido quando a paisagem falha e só cria uma sessão ao tocar duas vezes', async () => {
  const { result } = await renderHook(() => useEmbarque({ caminhoRapido: true }));
  await waitFor(() => expect(result.current.etapa.tipo).toBe('paisagem-falhou'));
  await act(async () => {
    await Promise.all([result.current.embarcarComGlobo(), result.current.embarcarComGlobo()]);
    result.current.confirmarEmbarque();
  });
  expect(criarSessao).toHaveBeenCalledTimes(1);
  expect(criarSessao).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ comGlobo: true }));
  expect(result.current.etapa.tipo).toBe('embarcou');
});

it.each(['tempo', 'rota', 'classe'])('revalida %s antes de gravar o embarque com globo', async (mudanca) => {
  const { result } = await renderHook(() => useEmbarque({ caminhoRapido: true }));
  await waitFor(() => expect(result.current.etapa.tipo).toBe('paisagem-falhou'));
  if (mudanca === 'tempo') jest.mocked(Date.now).mockReturnValue(inicio + 18 * 60_000);
  if (mudanca === 'rota') mockCliente.getQueryData.mockReturnValue({ ...dados, voos: [{ ...v, destino: v.origem }] });
  if (mudanca === 'classe') {
    await act(() => useNovoVoo.setState({ tempoMin: 185 }));
    mockCliente.getQueryData.mockReturnValue({ ...dados, voos: [{ ...v, pousoPrevistoEm: inicio + 185 * 60_000 }] });
  }
  await act(async () => result.current.embarcarComGlobo());
  expect(result.current.etapa.tipo).toBe('voo-sumiu');
  expect(criarSessao).not.toHaveBeenCalled();
});

it('retoma o voo vencedor de uma disputa e não o cancela ao sair', async () => {
  const existente = { id: 'existente' } as NonNullable<Awaited<ReturnType<typeof sessaoEmAndamento>>>;
  jest.mocked(sessaoEmAndamento).mockResolvedValueOnce(null).mockResolvedValueOnce(existente);
  jest.mocked(criarSessao).mockRejectedValueOnce(new SessaoJaEmAndamento());
  const { result, unmount } = await renderHook(() => useEmbarque({ caminhoRapido: true }));
  await waitFor(() => expect(result.current.etapa.tipo).toBe('paisagem-falhou'));
  await act(async () => result.current.embarcarComGlobo());
  expect(result.current.etapa.tipo).toBe('retomar');
  await unmount();
  expect(jest.requireMock('@/data/sessoes/repositorio').cancelarEmbarque).not.toHaveBeenCalled();
});
