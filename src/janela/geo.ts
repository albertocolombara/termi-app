// Rota, posição, rumo e sol — mesmas contas do protótipo web da janela.
// A tela de teste da janela voa Barcelona → Londres, com os blocos baixados do R2 como num voo real.

export const ROUTE = {
  from: { code: 'BCN', city: 'Barcelona', lat: 41.2971, lon: 2.0785 },
  to: { code: 'LHR', city: 'Londres', lat: 51.47, lon: -0.4543 },
  speedKmh: 874,
  distKm: 1148,
};

const rad = Math.PI / 180;
const v3 = (la: number, lo: number) => [
  Math.cos(la * rad) * Math.cos(lo * rad),
  Math.cos(la * rad) * Math.sin(lo * rad),
  Math.sin(la * rad),
];
const A = v3(ROUTE.from.lat, ROUTE.from.lon);
const B = v3(ROUTE.to.lat, ROUTE.to.lon);
const OM = Math.acos(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]);

/** Posição [lat, lon] num trecho de 0 a 1 do grande círculo. */
export function pos(t: number): [number, number] {
  const s0 = Math.sin((1 - t) * OM) / Math.sin(OM);
  const s1 = Math.sin(t * OM) / Math.sin(OM);
  const v = [A[0] * s0 + B[0] * s1, A[1] * s0 + B[1] * s1, A[2] * s0 + B[2] * s1];
  return [Math.asin(v[2]) / rad, Math.atan2(v[1], v[0]) / rad];
}

export function bearing(a: [number, number], b: [number, number]) {
  const [la1, lo1] = a.map((x) => x * rad);
  const [la2, lo2] = b.map((x) => x * rad);
  const y = Math.sin(lo2 - lo1) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(lo2 - lo1);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

export { sun } from '@/domain/janela/sol';

/**
 * Trecho do voo num instante. O avião voa na velocidade real; voos mais curtos
 * que a rota inteira começam no meio do caminho, para pousar no horário em Londres.
 */
export function progressAt(now: number, startAt: number, endAt: number) {
  const totalMin = (endAt - startAt) / 60000;
  const routeMin = (ROUTE.distKm / ROUTE.speedKmh) * 60;
  const remainingMin = Math.max(0, (endAt - now) / 60000);
  if (totalMin <= routeMin) return Math.min(1, Math.max(0, 1 - remainingMin / routeMin));
  // Voo mais longo que a rota: estica o trajeto para caber no tempo.
  return Math.min(1, Math.max(0, 1 - remainingMin / totalMin));
}
