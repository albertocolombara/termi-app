/**
 * Bottom sheet para alterar a meta diária (Figma M5b · 907:5890).
 *
 * Aberto por Ajustes → Voo → Meta diária ou tocando no bloco "Meta de hoje" no Início.
 * Segue v4 Clean sem bordas decorativas:
 * - chips inativos sem contorno (só o chip selecionado usa borda amarela);
 * - prévia de bônus em bloco tonal recuado (`color.bg.app` sobre `color.bg.sheet`), sem borda.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { recompensaDaMeta } from '@/domain/meta/metaDiaria';
import type { Classe } from '@/domain/sessao/duracao';
import { META_DIARIA_PADRAO, METAS_DIARIAS_H, type MetaDiariaH } from '@/domain/onboarding/plano';
import { BottomSheet, Button, color, haptic, radius, space, Text } from '@/ds';
import { duracao } from '@/features/voo/formato';
import { t } from '@/i18n';

export type FolhaAlterarMetaProps = {
  visivel: boolean;
  metaAtual: MetaDiariaH | null;
  /** Minutos já contabilizados hoje quando a meta é apresentada pela primeira vez. */
  minutosQueContam?: number;
  /** Meta mantida hoje quando a escolha só começa amanhã. */
  manterHoje?: MetaDiariaH | null;
  podeSalvar: boolean;
  /** Classe atual do usuário: no Plus a prévia do bônus vale em dobro. */
  classe?: Classe;
  onSalvar: (novaMeta: MetaDiariaH) => boolean;
  onFechar: () => void;
};

export function FolhaAlterarMeta({ visivel, metaAtual, minutosQueContam, manterHoje, podeSalvar, classe = 'economica', onSalvar, onFechar }: FolhaAlterarMetaProps) {
  const [escolha, setEscolha] = useState<MetaDiariaH | null>(null);
  const [confirmacao, setConfirmacao] = useState<string | null>(null);
  const selecionada = escolha ?? metaAtual ?? META_DIARIA_PADRAO;

  const { milhas, dolares } = recompensaDaMeta(selecionada, classe);
  const definindo = metaAtual === null;
  let subtitulo = t(definindo ? 'onboardingV2.metaTexto' : 'metaDiaria.alterarSubtitulo');
  if (manterHoje) subtitulo = t('metaDiaria.alterarAmanhaSubtitulo', { h: manterHoje });
  else if (definindo && minutosQueContam) subtitulo = t('onboardingV2.metaComProgresso', { tempo: duracao(minutosQueContam) });

  const tocarChip = (h: MetaDiariaH) => {
    if (h !== selecionada) haptic.selecao();
    setEscolha(h);
  };

  const fechar = () => {
    setEscolha(null);
    setConfirmacao(null);
    onFechar();
  };

  const salvar = () => {
    if (!onSalvar(selecionada)) return;
    if (definindo || selecionada === metaAtual) return fechar();

    if (manterHoje && selecionada !== manterHoje) {
      setConfirmacao(t('metaDiaria.salvaParaAmanha', { hoje: manterHoje, nova: selecionada }));
    } else {
      setConfirmacao(t('metaDiaria.salvaDesdeHoje', { h: selecionada }));
    }
  };

  if (confirmacao) {
    return (
      <BottomSheet
        visible={visivel}
        onClose={fechar}
        title={t('metaDiaria.metaAtualizada')}
        footer={<Button size="medium" icon={null} label={t('metaDiaria.fechar')} onPress={fechar} />}
      >
        <Text variant="Body/Medium 14" accessibilityRole="alert" accessibilityLiveRegion="polite">{confirmacao}</Text>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      visible={visivel}
      onClose={fechar}
      title={t(definindo ? 'onboardingV2.definirMeta' : 'metaDiaria.alterarTitulo')}
      subtitle={subtitulo}
      footer={
        <View style={{ gap: space[8] }}>
          <Button variant="primary" size="medium" icon={null} disabled={!podeSalvar} label={t(manterHoje ? 'metaDiaria.salvarAmanha' : 'metaDiaria.salvar')} onPress={salvar} />
          {definindo ? <Button variant="link" size="medium" label={t('onboarding.agoraNao')} onPress={fechar} /> : null}
        </View>
      }
    >
      <View style={styles.corpo}>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {METAS_DIARIAS_H.map((h) => {
            const ativo = selecionada === h;
            return (
              <Pressable
                key={h}
                accessibilityRole="radio"
                accessibilityState={{ checked: ativo }}
                onPress={() => tocarChip(h)}
                style={({ pressed }) => [styles.chip, ativo && styles.chipAtivo, pressed && { opacity: 0.82 }]}
              >
                <Text variant="Body/Large Medium 16" tone={ativo ? 'accent' : 'primary'} numberOfLines={1}>
                  {`${h} h`}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.previa}>
          <Text variant="Caption/Medium 12" tone="tertiary" style={styles.centralizado}>
            {t('metaDiaria.previaBonus', { h: selecionada })}
          </Text>
          <View style={styles.valores}>
            <View style={styles.coluna}>
              <Text variant="Heading/Data 24" style={styles.numero}>
                {`+${milhas.toLocaleString('pt-BR')}`}
              </Text>
              <Text variant="Caption/Regular 12" tone="tertiary">
                {t('metaDiaria.milhasBonus')}
              </Text>
            </View>
            <View style={styles.divisor} />
            <View style={styles.coluna}>
              <Text variant="Heading/Data 24" tone="accent" style={styles.numero}>
                {`+$${dolares}`}
              </Text>
              <Text variant="Caption/Regular 12" tone="tertiary">
                {t('metaDiaria.paraSouvenirs')}
              </Text>
            </View>
          </View>
        </View>

        <Text variant="Caption/Regular 12" tone="muted" style={styles.centralizado}>
          {t('metaDiaria.regraDiaria')}
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  corpo: { gap: space[16], paddingTop: space[4], paddingBottom: space[4] },
  chips: { flexDirection: 'row', gap: space[8] },
  chip: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.cta,
    backgroundColor: color.surface.card,
  },
  chipAtivo: {
    backgroundColor: color.accent.container,
    borderWidth: 1,
    borderColor: color.accent.default,
  },
  previa: {
    gap: space[10],
    paddingVertical: space[14],
    paddingHorizontal: space[14],
    borderRadius: radius.card,
    backgroundColor: color.bg.app,
  },
  valores: { flexDirection: 'row', alignItems: 'center' },
  coluna: { flex: 1, alignItems: 'center', gap: space[2] },
  numero: { fontSize: 22, lineHeight: 26, fontWeight: '600' },
  divisor: { width: StyleSheet.hairlineWidth, height: 30, backgroundColor: color.border.subtle },
  centralizado: { textAlign: 'center' },
});

