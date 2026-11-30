import { useRef, useState } from 'react';
import { View } from 'react-native';

import { useAjustes } from '@/data/preferencias/ajustes';
import { useOnboarding } from '@/data/preferencias/onboarding';
import type { Voo } from '@/domain/voos/tipos';
import { BottomSheet, Button, Cauda, color, radius, space, Text } from '@/ds';
import { t } from '@/i18n';
import { alarmeExatoPermitido, pedirAlarmeExato, pedirPermissaoDeNotificacoes } from '@/services/avisos';

import { horaLocal, nomeDoLugar } from './formato';
import { useNovoVoo } from './novoVoo';

/** Compartilhado pelo caminho rápido do dial e pelo cartão de embarque. */
export function useAvisoDoPrimeiroVoo(onEmbarcar: (voo: Voo) => void) {
  const [voo, setVoo] = useState<Voo | null>(null);
  const [visivel, setVisivel] = useState(false);
  const aberta = useRef(false);

  return {
    solicitarEmbarque: (escolhido: Voo) => {
      const avisoVisto = useOnboarding.getState().avisoDoPrimeiroVooVisto;
      if (avisoVisto && useNovoVoo.getState().etapaDoTesteDeOnboarding !== 'aviso') {
        onEmbarcar(escolhido);
      } else {
        aberta.current = true;
        setVoo(escolhido);
        setVisivel(true);
      }
    },
    folha: {
      voo,
      visivel,
      onFechar: () => {
        aberta.current = false;
        setVisivel(false);
      },
      onEmbarcar: (escolhido: Voo, ativar: boolean) => {
        if (!aberta.current) return;
        aberta.current = false;
        useAjustes.getState().mudar({ avisoDePouso: ativar });
        useOnboarding.getState().mudar({ avisoDoPrimeiroVooVisto: true });
        const novoVoo = useNovoVoo.getState();
        if (novoVoo.etapaDoTesteDeOnboarding === 'aviso') novoVoo.setEtapaDoTesteDeOnboarding('pouso');
        setVisivel(false);
        onEmbarcar(escolhido);
      },
    },
  };
}

export function FolhaAvisoDoPrimeiroVoo({
  voo, visivel, onFechar, onEmbarcar,
}: {
  voo: Voo | null;
  visivel: boolean;
  onFechar: () => void;
  onEmbarcar: (voo: Voo, ativar: boolean) => void;
}) {
  const [exato, setExato] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const bloqueado = useRef(false);

  const fechar = () => {
    if (bloqueado.current) return;
    setExato(false);
    onFechar();
  };

  const seguir = (ativar: boolean) => {
    if (!voo) return;
    setExato(false);
    onEmbarcar(voo, ativar);
  };

  const ativarAviso = async () => {
    if (!voo || bloqueado.current) return;
    bloqueado.current = true;
    setOcupado(true);
    try {
      if (exato) {
        if (await pedirAlarmeExato().catch(() => false)) seguir(true);
        return;
      }
      const permitido = await pedirPermissaoDeNotificacoes().catch(() => false);
      if (permitido && (await alarmeExatoPermitido()) === false) {
        setExato(true);
        return;
      }
      seguir(permitido);
    } finally {
      bloqueado.current = false;
      setOcupado(false);
    }
  };

  return (
    <BottomSheet
      visible={visivel}
      onClose={fechar}
      title={t(exato ? 'onboardingV2.alarmeTitulo' : 'onboardingV2.avisoTitulo')}
      subtitle={t(exato ? 'onboardingV2.alarmeTexto' : 'onboardingV2.avisoTexto')}
      footer={
        <View style={{ gap: space[8] }}>
          <Button size="medium" icon={null} label={t(exato ? 'onboardingV2.abrirConfiguracoes' : 'onboardingV2.ativarAviso')} loading={ocupado} onPress={ativarAviso} />
          <Button
            size="medium"
            variant="secondary"
            icon={null}
            label={t('onboardingV2.embarcarSemAviso')}
            disabled={ocupado}
            onPress={() => {
              if (!bloqueado.current) seguir(false);
            }}
          />
        </View>
      }
    >
      {voo ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[8], padding: space[12], borderRadius: radius.card, backgroundColor: color.surface.card }}>
          <Cauda pais={voo.companhiaPais} tamanho={24} />
          <Text variant="Body/Small 13" style={{ flex: 1 }}>{`${nomeDoLugar(voo.origem)} → ${nomeDoLugar(voo.destino)}`}</Text>
          <Text variant="Caption/Regular 12" tone="secondary">
            {t('onboardingV2.pousoPrevisto', { hora: horaLocal(voo.pousoPrevistoEm) })}
          </Text>
        </View>
      ) : null}
    </BottomSheet>
  );
}
