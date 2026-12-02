/**
 * Só em builds de teste: memória do app agora, por categoria, atualizada a cada 2 s. Serve para
 * ver se a janela acumula memória durante o voo (Alberto, 01/12/2026; CLAUDE.md §10).
 * Abra os Ajustes durante o voo: a janela continua montada por baixo.
 */
import { useEffect, useState } from 'react';

import { t } from '@/i18n';
import { forcarLimpezaDeMemoria, memoriaDoApp } from '@/services/diagnostico';

import { useTesteDaJanela } from '@/data/preferencias/testeDaJanela';

import { LinhaComInterruptor, LinhaComValor, Secao } from './Grupo';

const mbDeKb = (kb: number) => `${Math.round(kb / 1024).toLocaleString('pt-BR')} MB`;

export function MedidorDeMemoria() {
  const [m, setM] = useState(memoriaDoApp);
  const [limpeza, setLimpeza] = useState<string | null>(null);
  const leve = useTesteDaJanela((s) => s.leve);
  const mudarLeve = useTesteDaJanela((s) => s.mudar);
  useEffect(() => {
    const id = setInterval(() => setM(memoriaDoApp()), 2000);
    return () => clearInterval(id);
  }, []);
  const app = m.app;
  return (
    <Secao titulo={t('ajustes.memoria.titulo')}>
      <LinhaComValor
        titulo={t('ajustes.memoria.agora')}
        descricao={
          app
            ? `${t('ajustes.memoria.detalhe', {
                graficos: mbDeKb(app.graficos),
                nativo: mbDeKb(app.nativo),
                js: m.jsBytes === null ? '—' : mbDeKb(m.jsBytes / 1024),
                java: mbDeKb(app.java),
                codigo: mbDeKb(app.codigo),
                outros: mbDeKb(app.outros),
              })}\n${t('ajustes.memoria.pico', { mb: mbDeKb(m.picoKb) })}`
            : t('ajustes.memoria.indisponivel')
        }
        valor={app ? mbDeKb(app.total) : '—'}
        onPress={() => setM(memoriaDoApp())}
      />
      <LinhaComValor
        titulo={t('ajustes.memoria.limpar')}
        descricao={limpeza ?? t('ajustes.memoria.limparDescricao')}
        valor=""
        onPress={() => {
          const antes = memoriaDoApp().app?.total ?? 0;
          if (!forcarLimpezaDeMemoria()) return setLimpeza(t('ajustes.memoria.semLimpeza'));
          // Mede de novo depois de a thread de interface também limpar.
          setTimeout(() => {
            const depois = memoriaDoApp().app?.total ?? 0;
            setLimpeza(t('ajustes.memoria.limpou', { antes: mbDeKb(antes), depois: mbDeKb(depois) }));
          }, 1500);
        }}
      />
      <LinhaComInterruptor titulo={t('ajustes.memoria.janelaLeve')} descricao={t('ajustes.memoria.janelaLeveDescricao')} valor={leve} onMudar={mudarLeve} />
    </Secao>
  );
}
