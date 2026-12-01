const rad = Math.PI / 180;

/** Elevação do sol (rad) e direção no referencial leste/norte/cima. */
export function sun(ms: number, lat: number, lon: number) {
  const n = ms / 864e5 + 2440587.5 - 2451545;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 4e-7 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;
  const H = (gmst + lon) * rad - ra;
  const la = lat * rad;
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { el, v: [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)] };
}

export type LuzDaJanela = 'dia' | 'crepusculo' | 'noite';

/** Usa a faixa de luz do nascer e do pôr do sol reconhecida na prévia da janela. */
export function luzPelaElevacao(graus: number): LuzDaJanela {
  if (graus > 12) return 'dia';
  if (graus < -6) return 'noite';
  return 'crepusculo';
}
