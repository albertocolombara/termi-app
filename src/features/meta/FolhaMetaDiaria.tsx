/**
 * Bottom sheet de Meta diária alcançada (Figma 05b / 903:15366 e I1c / 900:5691).
 *
 * Dois estados:
 * - Ainda não resgatado hoje: botão primário amarelo "Resgatar bônus" (credita 1× no dia).
 * - Já resgatado hoje: botão secundário "Fechar" (reabrir o bloco só consulta o bônus do dia).
 */
import { StyleSheet, View } from 'react-native';

import { DOLARES_BONUS_POR_HORA, MILHAS_BONUS_POR_HORA, recompensaDaMeta } from '@/domain/meta/metaDiaria';
import { BottomSheet, Button, color, haptic, Icon, radius, space, Text } from '@/ds';
import { t } from '@/i18n';

export type FolhaMetaDiariaProps = {
  visivel: boolean;
  metaH: number;
  jaResgatado: boolean;
  resgatando?: boolean;
  onResgatar: () => void;
  onFechar: () => void;
};

export function FolhaMetaDiaria({ visivel, metaH, jaResgatado, resgatando, onResgatar, onFechar }: FolhaMetaDiariaProps) {
  const { milhas, dolares } = recompensaDaMeta(metaH);

  const tocarResgatar = () => {
    if (jaResgatado || resgatando) return;
    haptic.sucesso();
    onResgatar();
  };

  return (
    <BottomSheet
      visible={visivel}
      onClose={onFechar}
      footer={
        jaResgatado ? (
          <Button variant="secondary" label={t('metaDiaria.fechar')} onPress={onFechar} />
        ) : (
          <Button variant="primary" label={t('metaDiaria.resgatar')} disabled={resgatando} onPress={tocarResgatar} />
        )
      }
    >
      <View style={styles.corpo}>
        <View style={styles.cabecalho}>
          <View style={styles.medalhao}>
            <Icon name="confirmacao" size={24} color={color.status.success} />
          </View>
          <View style={styles.textos}>
            <Text variant="Heading/Sheet 22" accessibilityRole="header" style={styles.centralizado}>
              {t('metaDiaria.alcancada')}
            </Text>
            <Text variant="Body/Medium 14" tone="tertiary" style={styles.subtitulo}>
              {t('metaDiaria.subtitulo', { h: metaH })}
            </Text>
          </View>
        </View>

        <View style={styles.cartaoRecompensa}>
          <View style={styles.coluna}>
            <Text variant="Heading/Data 24" style={styles.valor}>
              {`+${milhas.toLocaleString('pt-BR')}`}
            </Text>
            <Text variant="Caption/Regular 12" tone="tertiary">
              {t('metaDiaria.milhasBonus')}
            </Text>
          </View>
          <View style={styles.divisor} />
          <View style={styles.coluna}>
            <Text variant="Heading/Data 24" tone="accent" style={styles.valor}>
              {`+$${dolares}`}
            </Text>
            <Text variant="Caption/Regular 12" tone="tertiary">
              {t('metaDiaria.paraSouvenirs')}
            </Text>
          </View>
        </View>

        <Text variant="Caption/Regular 12" tone="muted" style={styles.centralizado}>
          {t('metaDiaria.regra', { h: metaH, milhas: MILHAS_BONUS_POR_HORA, dolares: DOLARES_BONUS_POR_HORA })}
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  corpo: { gap: space[16], paddingTop: space[4], paddingBottom: space[4] },
  cabecalho: { alignItems: 'center', gap: space[12] },
  medalhao: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(68, 206, 50, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(68, 206, 50, 0.30)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { alignItems: 'center', gap: space[6], paddingHorizontal: space[8] },
  centralizado: { textAlign: 'center' },
  subtitulo: { textAlign: 'center', lineHeight: 20 },
  cartaoRecompensa: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space[16],
    paddingHorizontal: space[12],
    borderRadius: radius.card,
    backgroundColor: color.surface.card,
    borderWidth: 1,
    borderColor: color.border.subtle,
  },
  coluna: { flex: 1, alignItems: 'center', gap: space[4] },
  valor: { fontWeight: '600' },
  divisor: { width: StyleSheet.hairlineWidth, height: 34, backgroundColor: color.border.subtle },
});
