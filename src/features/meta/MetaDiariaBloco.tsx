/**
 * Bloco compacto da meta diária (Figma I1 · Meta de hoje / I1b & 05b · Meta diária alcançada).
 *
 * - Em andamento: "Meta de hoje" + tempo focado "de Nh" + barra amarela de progresso.
 * - Alcançada: "Meta diária alcançada" + "✓ Nh" + barra verde cheia (toque abre a folha do bônus).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { color, Icon, radius, space, Text } from '@/ds';
import { duracaoTotal } from '@/features/voo/formato';
import { t } from '@/i18n';

export type MetaDiariaBlocoProps = {
  metaH: number | null;
  minutosHoje: number;
  alcancada: boolean;
  metaAmanha?: number | null;
  onAbrirFolha?: () => void;
  onAlterarMeta?: () => void;
};

export function MetaDiariaBloco({ metaH, minutosHoje, alcancada, metaAmanha, onAbrirFolha, onAlterarMeta }: MetaDiariaBlocoProps) {
  const aviso = metaAmanha ? t('ajustes.metaAmanha', { h: metaAmanha }) : undefined;
  const proximaMeta = aviso ? <Text variant="Caption/Regular 12" tone="secondary">{aviso}</Text> : null;
  if (metaH === null) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('metaDiaria.definirAcessivel')}
        hitSlop={8}
        onPress={onAlterarMeta}
        style={({ pressed }) => [styles.bloco, pressed && { opacity: 0.78 }]}
      >
        <View style={styles.linha}>
          <Text variant="Caption/Regular 12" tone="secondary">
            {t('metaDiaria.definir')}
          </Text>
          <Icon name="chevronRight" size={14} color={color.text.tertiary} />
        </View>
        <View style={styles.trilho} />
      </Pressable>
    );
  }

  const metaMin = metaH * 60;
  const progresso = metaMin > 0 ? Math.min(1, minutosHoje / metaMin) : 0;

  if (alcancada) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('metaDiaria.alcancadaAcessivel', { h: metaH })}
        accessibilityHint={aviso}
        hitSlop={8}
        onPress={onAbrirFolha}
        style={({ pressed }) => [styles.bloco, pressed && { opacity: 0.78 }]}
      >
        <View style={styles.linha}>
          <Text variant="Caption/Regular 12" tone="primary">
            {t('metaDiaria.alcancada')}
          </Text>
          <View style={styles.valorDireita}>
            <Icon name="confirmacao" size={13} color={color.status.success} />
            <Text variant="Caption/Strong 12" style={{ fontSize: 12.5 }}>
              {`${metaH}h`}
            </Text>
          </View>
        </View>
        <View style={styles.trilho}>
          <View style={[styles.barra, styles.barraConcluida]} />
        </View>
        {proximaMeta}
      </Pressable>
    );
  }

  const conteudo = (
    <>
      <View style={styles.linha}>
        <Text variant="Caption/Regular 12" tone="tertiary">
          {t('metaDiaria.hoje')}
        </Text>
        <View style={styles.valorDireita}>
          <Text variant="Caption/Strong 12" style={{ fontSize: 12.5 }}>
            {duracaoTotal(minutosHoje)}
          </Text>
          <Text variant="Caption/Regular 12" tone="tertiary">
            {t('metaDiaria.deHoras', { h: metaH })}
          </Text>
        </View>
      </View>
      <View style={styles.trilho}>
        <View style={[styles.barra, { width: `${Math.round(progresso * 100)}%` }]} />
      </View>
      {proximaMeta}
    </>
  );

  if (onAlterarMeta) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('metaDiaria.alterarAcessivel', { focado: duracaoTotal(minutosHoje), h: metaH })}
        accessibilityHint={aviso}
        hitSlop={8}
        onPress={onAlterarMeta}
        style={({ pressed }) => [styles.bloco, pressed && { opacity: 0.78 }]}
      >
        {conteudo}
      </Pressable>
    );
  }

  return <View style={styles.bloco}>{conteudo}</View>;
}

const styles = StyleSheet.create({
  bloco: { gap: space[8] },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  valorDireita: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  trilho: { height: 3, borderRadius: radius.full, backgroundColor: color.surface.default, overflow: 'hidden' },
  barra: { height: '100%', borderRadius: radius.full, backgroundColor: color.accent.default },
  barraConcluida: { width: '100%', backgroundColor: color.status.success },
});

