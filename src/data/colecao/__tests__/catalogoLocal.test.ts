import { renderHook } from '@testing-library/react-native';
import { useCatalogo } from '../catalogo';
import { lerCatalogo } from '@/domain/colecao/catalogo';

const mockConsulta = { data: null as ReturnType<typeof lerCatalogo> };
jest.mock('@tanstack/react-query', () => ({ useQuery: () => mockConsulta }));
jest.mock('expo-sqlite/kv-store', () => ({ Storage: { getItemSync: () => null } }));
jest.mock('@/config/env', () => ({ env: {} }));

it('abre com a coleção aprovada sem rede e só inclui medalhas retiradas quando já adquiridas', async () => {
  const { result, rerender } = await renderHook((adquiridos: Set<string>) => useCatalogo(adquiridos), {
    initialProps: new Set<string>(),
  });
  expect(result.current.map((s) => s.pais).sort()).toEqual(['AE','AR','AU','BR','CA','CN','DE','EG','FR','GB','IT','JP','US','ZA']);
  mockConsulta.data = lerCatalogo(require('../souvenirs-arquivados.json'));
  await rerender(new Set(['pais-pt']));
  expect(result.current.some((s) => s.id === 'pais-pt')).toBe(true);
  expect(result.current.some((s) => s.id === 'pais-es')).toBe(false);
});
