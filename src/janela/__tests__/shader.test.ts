import { ATLAS_PX, SKSL } from '../shader';

// O shader converte coordenadas em pixels do mosaico: o tamanho precisa ser o mesmo dos mosaicos
// montados. Já ficou fixo em 2048 e a paisagem saiu esticada (02/12/2026).
it('o shader usa o tamanho atual dos mosaicos', () => {
  expect(SKSL).toContain(`SZN = float2(${ATLAS_PX.near}.0, ${ATLAS_PX.near}.0)`);
  expect(SKSL).toContain(`SZM = float2(${ATLAS_PX.mid}.0, ${ATLAS_PX.mid}.0)`);
  expect(SKSL).toContain(`SZI = float2(${ATLAS_PX.imp}.0, ${ATLAS_PX.imp}.0)`);
});
