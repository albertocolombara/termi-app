import { en } from './en';
import { locale, t, useIdioma } from './index';
import { ptBR } from './pt-BR';

describe('t()', () => {
  afterEach(() => {
    useIdioma.getState().escolher('pt-BR');
  });

  it('substitui variáveis em pt-BR e em inglês nativo', () => {
    useIdioma.getState().escolher('pt-BR');
    expect(locale()).toBe('pt-BR');
    expect(t('avisos.pousoCorpo', { min: 25 })).toBe('25 min de voo. Abra para ver o que o voo rendeu.');

    useIdioma.getState().escolher('en');
    expect(locale()).toBe('en-US');
    expect(t('avisos.pousoCorpo', { min: 25 })).toBe('25 min flight complete. Open to see your rewards.');
    expect(t('diario.titulo')).toBe('Logbook');
    expect(t('niveis.nomade.nome')).toBe('Nomad');
  });

  it('não usa os termos proibidos na interface', () => {
    expect(JSON.stringify(ptBR).toLowerCase()).not.toMatch(/desembarcar|desist/);
    expect(JSON.stringify(en).toLowerCase()).not.toMatch(/\bgive up\b|\bdisembark\b/);
  });
});
