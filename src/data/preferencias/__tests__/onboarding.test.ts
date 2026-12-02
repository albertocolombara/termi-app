import { Storage } from 'expo-sqlite/kv-store';

jest.mock('expo-sqlite/kv-store', () => ({
  Storage: { getItemSync: jest.fn(), setItemSync: jest.fn() },
}));

const ler = jest.mocked(Storage.getItemSync);
const salvar = jest.mocked(Storage.setItemSync);

function reabrir() {
  let estado: ReturnType<typeof import('../onboarding').useOnboarding.getState> | undefined;
  jest.isolateModules(() => {
    const { useOnboarding } = jest.requireActual<typeof import('../onboarding')>('../onboarding');
    estado = useOnboarding.getState();
  });
  if (!estado) throw new Error('O onboarding não foi inicializado');
  return estado;
}

beforeEach(() => {
  ler.mockReset().mockReturnValue(null);
  salvar.mockReset();
});

it('mantém o aviso pendente e a meta opcional ao ir para o Início e reabrir o app', () => {
  reabrir().mudar({ concluido: true });
  const registro = salvar.mock.lastCall?.[1];
  if (typeof registro !== 'string') throw new Error('As preferências deveriam ser salvas em JSON');
  ler.mockReturnValue(registro);

  expect(reabrir()).toMatchObject({ concluido: true, avisoDoPrimeiroVooVisto: false, metaDiariaH: null });
});

it('preserva a meta salva e o onboarding concluído nos perfis da versão anterior', () => {
  ler.mockReturnValue(JSON.stringify({ concluido: true, metaDiariaH: 4 }));

  expect(reabrir()).toMatchObject({ concluido: true, avisoDoPrimeiroVooVisto: true, metaDiariaH: 4 });
});

it('restaura a meta recorrente e a exceção de hoje após fechar e reabrir o app', () => {
  const metas = { metaDiariaH: 1, metaPreservada: { dia: '2026-12-01', horas: 2 } } as const;
  reabrir().mudar(metas);
  const registro = salvar.mock.lastCall?.[1];
  if (typeof registro !== 'string') throw new Error('As metas deveriam ser salvas juntas');
  ler.mockReturnValue(registro);
  expect(reabrir()).toMatchObject(metas);
});
