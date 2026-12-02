import { datasDaAssinatura, economiaDoAnual, emReais, PRECO_CENTAVOS } from '../planos';

const DIA = 24 * 60 * 60 * 1000;

describe('planos da primeira classe', () => {
  it('calcula a economia do anual a partir dos preços (RN-19, RN-21)', () => {
    expect(economiaDoAnual()).toBe(50);
    expect(economiaDoAnual({ ...PRECO_CENTAVOS, anual: 14_900 })).toBe(17);
    expect(economiaDoAnual({ ...PRECO_CENTAVOS, anual: 20_000 })).toBe(0);
    expect(economiaDoAnual({ ...PRECO_CENTAVOS, mensal: 0 })).toBe(0);
  });

  it('formata em reais', () => {
    expect(emReais(8990)).toBe('R$ 89,90');
    expect(emReais(17990)).toBe('R$ 179,90');
    expect(emReais(1490)).toBe('R$ 14,90');
  });

  it('calcula datas de teste grátis, lembrete e cobrança por plano (RN-19, RN-21)', () => {
    const inicio = Date.UTC(2026, 11, 2, 12, 0, 0);

    const anual = datasDaAssinatura('anual', inicio, inicio);
    expect(anual.emTesteGratis).toBe(true);
    expect(anual.fimDoTesteEm).toBe(inicio + 7 * DIA);
    expect(anual.lembreteEm).toBe(inicio + 5 * DIA);
    expect(anual.proximaCobrancaEm).toBe(inicio + 7 * DIA);

    const anualAposTeste = datasDaAssinatura('anual', inicio, inicio + 8 * DIA);
    expect(anualAposTeste.emTesteGratis).toBe(false);
    expect(anualAposTeste.proximaCobrancaEm).toBe(inicio + 372 * DIA);

    const mensal = datasDaAssinatura('mensal', inicio, inicio);
    expect(mensal.emTesteGratis).toBe(false);
    expect(mensal.fimDoTesteEm).toBeNull();
    expect(mensal.proximaCobrancaEm).toBe(inicio + 30 * DIA);
    expect(mensal.lembreteEm).toBe(inicio + 28 * DIA);

    const vitalicio = datasDaAssinatura('vitalicio', inicio, inicio);
    expect(vitalicio).toEqual({
      emTesteGratis: false,
      fimDoTesteEm: null,
      lembreteEm: null,
      proximaCobrancaEm: null,
    });
  });
});
