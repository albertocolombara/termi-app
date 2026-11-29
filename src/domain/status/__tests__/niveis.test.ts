import { NIVEIS, nivelPorId, progressaoDeNiveis, statusDeViajante, subiuDeNivel } from '../niveis';

describe('statusDeViajante (RN-15)', () => {
  it('começa como Turista, a caminho de Mochileiro', () => {
    expect(statusDeViajante(0)).toEqual({ atual: NIVEIS[0], proximo: NIVEIS[1], faltam: 1000, progresso: 0 });
  });

  it('sobe de nível exatamente no limite', () => {
    expect(statusDeViajante(1000).atual.nome).toBe('Mochileiro');
    expect(statusDeViajante(999).atual.nome).toBe('Turista');
  });

  it('mostra quanto falta e o progresso dentro do nível (exemplo do Figma: 4.820 milhas)', () => {
    const s = statusDeViajante(4820);
    expect(s.atual.nome).toBe('Mochileiro');
    expect(s.proximo?.nome).toBe('Viajante');
    expect(s.faltam).toBe(180);
    expect(s.progresso).toBeCloseTo(0.955, 3);
  });

  it('no último nível não há próximo', () => {
    expect(statusDeViajante(500_000)).toMatchObject({ proximo: null, faltam: 0, progresso: 1 });
    expect(statusDeViajante(500_000).atual.nome).toBe('Nômade');
  });

  it('trata valores inválidos como zero', () => {
    expect(statusDeViajante(-50).atual.nome).toBe('Turista');
    expect(statusDeViajante(Number.NaN).faltam).toBe(1000);
  });
});

describe('progressaoDeNiveis (RN-15)', () => {
  it('marca os níveis alcançados, o atual e quanto falta para os próximos', () => {
    const p = progressaoDeNiveis(4820);
    expect(p).toHaveLength(NIVEIS.length);
    expect(p.map((e) => e.estado)).toEqual(['alcancado', 'atual', 'futuro', 'futuro', 'futuro', 'futuro', 'futuro']);
    expect(p[2].faltam).toBe(180);
    expect(p[1].faltam).toBe(0);
  });

  it('no último nível não há futuro', () => {
    const p = progressaoDeNiveis(200_000);
    expect(p[p.length - 1].estado).toBe('atual');
    expect(p.filter((e) => e.estado === 'futuro')).toHaveLength(0);
  });

  it('milhas inválidas contam como zero', () => {
    expect(progressaoDeNiveis(Number.NaN)[0].estado).toBe('atual');
  });
});

describe('subiuDeNivel', () => {
  it('retorna null quando permanece no mesmo nível', () => {
    expect(subiuDeNivel(200, 999)).toBeNull();
    expect(subiuDeNivel(15_000, 18_500)).toBeNull();
    expect(subiuDeNivel(120_000, 150_000)).toBeNull();
  });

  it('retorna o novo nível quando cruza o limite', () => {
    expect(subiuDeNivel(950, 1_100)?.id).toBe('mochileiro');
    expect(subiuDeNivel(14_800, 15_420)?.id).toBe('explorador');
    expect(subiuDeNivel(119_500, 120_000)?.id).toBe('nomade');
  });

  it('retorna o nível mais alto quando um ganho grande pula mais de um marco', () => {
    expect(subiuDeNivel(500, 5_500)?.id).toBe('viajante');
  });

  it('nivelPorId resolve níveis válidos e retorna undefined para ids desconhecidos', () => {
    expect(nivelPorId('explorador')?.nome).toBe('Explorador');
    expect(nivelPorId('inexistente')).toBeUndefined();
  });
});
