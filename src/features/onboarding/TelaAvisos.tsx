/**
 * Exemplos de notificações da tripulação. A OB5 do Onboarding 03 pede a permissão do celular.
 * A OB9 do fluxo anterior também configura o aviso de pouso e pede alarmes exatos.
 */
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { useAjustes } from '@/data/preferencias/ajustes';
import { color, Icon, radius, space, Text } from '@/ds';
import { t, type ChaveDeTexto } from '@/i18n';
import { alarmeExatoPermitido, pedirAlarmeExato, pedirPermissaoDeNotificacoes } from '@/services/avisos';

import { Cabecalho, TelaDoOnboarding } from './TelaDoOnboarding';

const EXEMPLOS: { titulo: ChaveDeTexto; texto: ChaveDeTexto; ha: string }[] = [
  { titulo: 'onboarding.exemploPouso', texto: 'onboarding.exemploPousoTexto', ha: '5m' },
  { titulo: 'onboarding.exemploFimDoServico', texto: 'onboarding.exemploFimDoServicoTexto', ha: '10m' },
  { titulo: 'onboarding.exemploServico', texto: 'onboarding.exemploServicoTexto', ha: '15m' },
];

type TelaAvisosProps = { variante?: 'avisos' } | { variante: 'notificacoes'; onContinuar: () => void };

export function TelaAvisos(props: TelaAvisosProps = {}) {
  const apenasNotificacoes = props.variante === 'notificacoes';
  const seguir = apenasNotificacoes ? props.onContinuar : () => router.push('/onboarding/janela');
  const solicitando = useRef(false);
  const [ocupado, setOcupado] = useState(false);

  const ativar = async () => {
    if (solicitando.current) return;
    solicitando.current = true;
    setOcupado(true);
    try {
      if (!apenasNotificacoes) useAjustes.getState().mudar({ avisoDePouso: true });
      const permitido = await pedirPermissaoDeNotificacoes().catch(() => false);
      if (!apenasNotificacoes && permitido && (await alarmeExatoPermitido()) === false) await pedirAlarmeExato().catch(() => false);
      seguir();
    } finally {
      solicitando.current = false;
      setOcupado(false);
    }
  };

  return (
    <TelaDoOnboarding
      rolar
      cta={{ label: t(apenasNotificacoes ? 'onboarding03.permitirNotificacoes' : 'onboarding.ativarAvisos'), onPress: ativar, disabled: ocupado }}
      link={{ label: t('onboarding.agoraNao'), onPress: () => { if (!solicitando.current) seguir(); } }}
    >
      <View style={{ gap: space[40] + space[12] }}>
        <Cabecalho
          titulo={t(apenasNotificacoes ? 'onboarding03.notificacoesTitulo' : 'onboarding.avisosTitulo')}
          texto={t(apenasNotificacoes ? 'onboarding03.notificacoesTexto' : 'onboarding.avisosTexto')}
        />
        <View style={styles.exemplos} accessible accessibilityLabel={t('onboarding.exemploDeAvisos')}>
          {EXEMPLOS.map((e) => (
            <Notificacao key={e.titulo} titulo={t(e.titulo)} texto={t(e.texto)} ha={e.ha} />
          ))}
          {/* As notificações somem no fundo (degradê do Figma). */}
          <View pointerEvents="none" style={styles.esmaecer} />
        </View>
      </View>
    </TelaDoOnboarding>
  );
}

/** Notificação de exemplo, no formato do Android. */
function Notificacao({ titulo, texto, ha }: { titulo: string; texto: string; ha: string }) {
  return (
    <View style={styles.notificacao} importantForAccessibility="no-hide-descendants">
      <View style={styles.icone}>
        <Icon name="suitcaseLine" size={18} color={color.brand.iconeDeBordo} />
      </View>
      <View style={{ flex: 1, gap: space[4] }}>
        <View style={styles.cabecalho}>
          <Text variant="Body/Large Medium 16" numberOfLines={1} style={{ flexShrink: 1 }}>
            {titulo}
          </Text>
          <Text variant="Caption/Regular 12" tone="secondary">
            • {ha}
          </Text>
        </View>
        <Text variant="Body/Small 13" tone="secondary">
          {texto}
        </Text>
      </View>
      <View style={styles.expandir}>
        <Icon name="chevronRight" size={14} color={color.text.secondary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  exemplos: { gap: space[10], paddingBottom: space[24] },
  notificacao: { flexDirection: 'row', alignItems: 'center', gap: space[14], padding: space[16], borderRadius: radius.lg, backgroundColor: color.surface.card },
  icone: { width: 24, height: 24, borderRadius: radius.sm, backgroundColor: color.bg.app, alignItems: 'center', justifyContent: 'center' },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  expandir: { width: 24, height: 24, borderRadius: 12, backgroundColor: color.surface.strong, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '90deg' }] },
  esmaecer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `linear-gradient(180deg, transparent 48%, ${color.bg.app} 96%)` },
});
