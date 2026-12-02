import { Storage } from 'expo-sqlite/kv-store';

jest.mock('expo-sqlite/kv-store', () => ({
  Storage: { getItemSync: jest.fn(), setItemSync: jest.fn() },
}));

it.each([
  [{}, 25, false],
  [{ servicoDeBordo: 'desligado' }, 25, true],
  [{ servicoDeBordo: 50, padraoDePausas: { quantidade: 0 } }, 50, true],
  [{ servicoDeBordo: 'desligado', padraoDePausas: { quantidade: 2 } }, 25, false],
  [{ servicoDeBordo: 50, comecarSemPausas: true }, 50, true],
] as const)('recupera a preferência de pausas de %j', (anterior, ritmo, semPausas) => {
  jest.mocked(Storage.getItemSync).mockReturnValue(JSON.stringify(anterior));
  jest.isolateModules(() => {
    const { useAjustes } = jest.requireActual<typeof import('../ajustes')>('../ajustes');
    expect(useAjustes.getState()).toMatchObject({ servicoDeBordo: ritmo, comecarSemPausas: semPausas });
    useAjustes.getState().mudar({ comecarSemPausas: !semPausas });
    expect(JSON.parse(String(jest.mocked(Storage.setItemSync).mock.lastCall?.[1]))).toMatchObject({
      servicoDeBordo: ritmo, comecarSemPausas: !semPausas,
    });
  });
});
