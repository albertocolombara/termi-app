import { guardarUltimoTempoDeFoco, ultimoTempoDeFoco } from '../ultimoTempo';

const mockGuardado = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (k: string) => mockGuardado.get(k) ?? null,
    setItemSync: (k: string, v: string) => mockGuardado.set(k, v),
  },
}));

describe('último tempo de foco do dial', () => {
  beforeEach(() => mockGuardado.clear());

  it('abre em 15 min na primeira vez', () => {
    expect(ultimoTempoDeFoco()).toBe(15);
  });

  it('abre no último tempo escolhido', () => {
    guardarUltimoTempoDeFoco(90);
    expect(ultimoTempoDeFoco()).toBe(90);
    guardarUltimoTempoDeFoco(40);
    expect(ultimoTempoDeFoco()).toBe(40);
  });

  it('ignora valor inválido ou abaixo do mínimo', () => {
    mockGuardado.set('ultimo-tempo-de-foco', 'abc');
    expect(ultimoTempoDeFoco()).toBe(15);
    mockGuardado.set('ultimo-tempo-de-foco', '5');
    expect(ultimoTempoDeFoco()).toBe(15);
  });
});
