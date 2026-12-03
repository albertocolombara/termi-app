/**
 * P5 · Gerenciar assinatura e P5b · Gerenciar assinatura (Vitalício)
 * (Figma 1124:7909 e 1127:7905 · seção 09 · Paywall). PRD: RF-38, RN-21; UC-14 (e A1 Vitalício).
 *
 * Planos recorrentes (Anual/Mensal): mostra status, datas honestas, toggle de lembrete antes da
 * cobrança, gerenciar no Google Play, restaurar compras e cancelar em dois toques.
 * Plano vitalício (P5b): mostra "Compra única", oculta lembrete de cobrança e cancelamento, e
 * mantém "Restaurar compras" com o rodapé de acesso permanente.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  cubicBezier,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAjustes } from '@/data/preferencias/ajustes';
import {
  AVISO_ANTES_DA_COBRANCA_DIAS,
  emReais,
  PRECO_CENTAVOS,
  type Plano,
} from '@/domain/compras/planos';
import {
  BottomSheet,
  Button,
  color,
  haptic,
  Icon,
  Plus,
  radius,
  screenGutter,
  space,
  Text,
  Toggle,
  TopBar,
} from '@/ds';
import { motion, useStateProgress } from '@/ds/motion';
import { locale, t } from '@/i18n';
import { abrirAssinaturasGooglePlay, useAssinatura } from '@/services/compras';

function formatarDataCurta(ms: number): string {
  try {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
      .format(new Date(ms))
      .replace(/\.(\s|$)/g, '$1');
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

type Folha = 'restaurar' | 'cancelar' | null;

const LINHA_PRESS_TRANSITION = {
  transform: [{ scale: 1 }],
  transitionProperty: 'transform',
  transitionDuration: motion.duration.press,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as const;

const SETA_PRESS_TRANSITION = {
  transform: [{ translateX: 0 }],
  transitionProperty: 'transform',
  transitionDuration: motion.duration.press,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as const;

export function TelaAssinatura({ planoForcado }: { planoForcado?: Plano } = {}) {
  // Hora fixada na montagem: a regra de pureza do React não aceita Date.now() durante a renderização.
  const [agora] = useState(() => Date.now());
  const insets = useSafeAreaInsets();
  const reduzir = useReducedMotion();
  const assinatura = useAssinatura(planoForcado);
  const lembrete = useAjustes((s) => s.lembreteAntesDaCobranca);
  const mudarAjustes = useAjustes((s) => s.mudar);
  const [folha, setFolha] = useState<Folha>(null);
  const [lembretePressionado, setLembretePressionado] = useState(false);

  const progressoLembrete = useStateProgress(lembrete, motion.duration.short3);
  const estiloDescricaoLembrete = useAnimatedStyle(() => ({
    opacity: interpolate(progressoLembrete.value, [0, 1], [0.45, 1]),
  }));

  const vitalicio = assinatura.plano === 'vitalicio';
  const mensal = assinatura.plano === 'mensal';
  const preco = emReais(PRECO_CENTAVOS[assinatura.plano]);

  const nomePlano = vitalicio
    ? t('assinatura.planoVitalicio')
    : mensal
      ? t('assinatura.planoMensal')
      : t('assinatura.planoAnual');

  const linhaPreco = vitalicio
    ? t('assinatura.compraUnica')
    : mensal
      ? t('assinatura.precoMensal', { preco })
      : t('assinatura.precoAnual', { preco });

  const linhaDetalhe = vitalicio
    ? t('assinatura.detalheVitalicio')
    : mensal
      ? t('assinatura.detalheMensal', { cobranca: formatarDataCurta(assinatura.proximaCobrancaEm ?? agora) })
      : assinatura.emTesteGratis && assinatura.fimDoTesteEm
        ? t('assinatura.detalheAnualTeste', {
            fim: formatarDataCurta(assinatura.fimDoTesteEm),
            cobranca: formatarDataCurta(assinatura.proximaCobrancaEm ?? assinatura.fimDoTesteEm),
          })
        : t('assinatura.detalheAnualRenova', {
            cobranca: formatarDataCurta(assinatura.proximaCobrancaEm ?? agora),
          });

  const lembreteDescricao = assinatura.lembreteEm
    ? t('assinatura.lembreteDescricaoComData', {
        data: formatarDataCurta(assinatura.lembreteEm),
        aviso: AVISO_ANTES_DA_COBRANCA_DIAS,
      })
    : t('assinatura.lembreteDescricaoPadrao', { aviso: AVISO_ANTES_DA_COBRANCA_DIAS });

  return (
    <View style={styles.tela}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space[6],
          paddingBottom: insets.bottom + space[32],
          paddingHorizontal: screenGutter,
          gap: space[24],
        }}
        showsVerticalScrollIndicator={false}
      >
        <TopBar title={t('assinatura.titulo')} onBack={() => router.back()} />

        {/* Card do plano atual (borderless tonal surface) */}
        <View style={styles.cartaoPlano}>
          <View style={styles.topoPlano}>
            <Plus />
            <View style={styles.badgeAtivo}>
              <View style={styles.pontoVerde} />
              <Text variant="Caption/Medium 12" style={styles.textoAtivo}>
                {t('assinatura.ativo')}
              </Text>
            </View>
          </View>
          <View style={styles.corpoPlano}>
            <Text variant="Heading/Sheet 22" accessibilityRole="header">
              {nomePlano}
            </Text>
            <Text variant="Body/Medium 14" tone="secondary">
              {linhaPreco}
            </Text>
            <Text variant="Body/Small 13" tone="tertiary" style={styles.detalhePlano}>
              {linhaDetalhe}
            </Text>
          </View>
        </View>

        {/* Seção de lembrete antes da cobrança (apenas recorrente — P5) */}
        {!vitalicio ? (
          <View style={styles.secao}>
            <Text variant="Caption/Medium 12" tone="muted" accessibilityRole="header">
              {t('assinatura.secaoAvisos')}
            </Text>
            <View style={styles.cartaoGrupo}>
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: lembrete }}
                accessibilityLabel={`${t('assinatura.lembreteTitulo')}, ${lembreteDescricao}`}
                onPressIn={() => setLembretePressionado(true)}
                onPressOut={() => setLembretePressionado(false)}
                onPress={() => {
                  haptic.selecao();
                  mudarAjustes({ lembreteAntesDaCobranca: !lembrete });
                }}
              >
                <Animated.View
                  style={[
                    styles.linha,
                    LINHA_PRESS_TRANSITION,
                    lembretePressionado && styles.linhaPressionada,
                    !reduzir && lembretePressionado && styles.linhaEscalaPressionada,
                  ]}
                >
                  <View style={styles.linhaTexto}>
                    <Text variant="Body/Medium 14">{t('assinatura.lembreteTitulo')}</Text>
                    <Animated.View style={estiloDescricaoLembrete}>
                      <Text variant="Body/Small 13" tone="tertiary">
                        {lembreteDescricao}
                      </Text>
                    </Animated.View>
                  </View>
                  <Toggle
                    value={lembrete}
                    onChange={(v) => mudarAjustes({ lembreteAntesDaCobranca: v })}
                  />
                </Animated.View>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Seção Gerenciamento */}
        <View style={styles.secao}>
          <Text variant="Caption/Medium 12" tone="muted" accessibilityRole="header">
            {t('assinatura.secaoGerenciamento')}
          </Text>
          <View style={styles.cartaoGrupo}>
            {!vitalicio ? (
              <>
                <LinhaAcao
                  titulo={t('assinatura.gerenciarPlayTitulo')}
                  descricao={t('assinatura.gerenciarPlayDescricao')}
                  onPress={() => {
                    haptic.toque();
                    abrirAssinaturasGooglePlay();
                  }}
                />
                <View style={styles.divisor} />
              </>
            ) : null}

            <LinhaAcao
              titulo={t('assinatura.restaurarTitulo')}
              descricao={t('assinatura.restaurarDescricao')}
              onPress={() => {
                haptic.toque();
                setFolha('restaurar');
              }}
            />

            {!vitalicio ? (
              <>
                <View style={styles.divisor} />
                <LinhaAcao
                  titulo={t('assinatura.cancelarTitulo')}
                  descricao={t('assinatura.cancelarDescricao')}
                  perigoso
                  onPress={() => {
                    haptic.toque();
                    setFolha('cancelar');
                  }}
                />
              </>
            ) : null}
          </View>
        </View>

        {/* Rodapé de tranquilização (não punitivo — UC-14) */}
        <Text variant="Body/Small 13" tone="tertiary" style={styles.rodape}>
          {vitalicio ? t('assinatura.rodapeVitalicio') : t('assinatura.rodapeRecorrente')}
        </Text>
      </ScrollView>

      <BottomSheet
        visible={folha === 'restaurar'}
        onClose={() => setFolha(null)}
        title={t('primeiraClasse.restaurarEmBreveTitulo')}
        subtitle={t('primeiraClasse.restaurarEmBreveTexto')}
        footer={<Button size="medium" icon={null} label={t('sobre.entendi')} onPress={() => setFolha(null)} />}
      />

      <BottomSheet
        visible={folha === 'cancelar'}
        onClose={() => setFolha(null)}
        title={t('assinatura.cancelarFolhaTitulo')}
        subtitle={t('assinatura.cancelarFolhaTexto')}
        footer={
          <View style={{ gap: space[10] }}>
            <Button
              size="medium"
              icon={null}
              label={t('assinatura.abrirGooglePlay')}
              onPress={() => {
                setFolha(null);
                abrirAssinaturasGooglePlay();
              }}
            />
            <Button
              variant="secondary"
              size="medium"
              icon={null}
              label={t('assinatura.manterAssinatura')}
              onPress={() => setFolha(null)}
            />
          </View>
        }
      />
    </View>
  );
}

function LinhaAcao({
  titulo,
  descricao,
  perigoso,
  onPress,
}: {
  titulo: string;
  descricao: string;
  perigoso?: boolean;
  onPress: () => void;
}) {
  const reduzir = useReducedMotion();
  const [pressionado, setPressionado] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}, ${descricao}`}
      onPressIn={() => setPressionado(true)}
      onPressOut={() => setPressionado(false)}
      onPress={onPress}
    >
      <Animated.View
        style={[
          styles.linha,
          LINHA_PRESS_TRANSITION,
          pressionado && styles.linhaPressionada,
          !reduzir && pressionado && styles.linhaEscalaPressionada,
        ]}
      >
        <View style={styles.linhaTexto}>
          <Text variant="Body/Medium 14" style={perigoso ? styles.textoPerigoso : undefined}>
            {titulo}
          </Text>
          <Text variant="Body/Small 13" tone="tertiary">
            {descricao}
          </Text>
        </View>
        <Animated.View style={[SETA_PRESS_TRANSITION, !reduzir && pressionado && styles.setaPressionada]}>
          <Icon name="chevronRight" size={16} color={perigoso ? color.status.destructive : color.text.tertiary} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: color.bg.app,
  },
  cartaoPlano: {
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    padding: space[20],
    gap: space[16],
  },
  topoPlano: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeAtivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[6],
    paddingHorizontal: space[10],
    paddingVertical: space[4],
    borderRadius: radius.full,
    backgroundColor: color.status.successContainer,
  },
  pontoVerde: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: color.status.success,
  },
  textoAtivo: {
    color: color.status.success,
  },
  corpoPlano: {
    gap: space[4],
  },
  detalhePlano: {
    marginTop: space[4],
    lineHeight: 19,
  },
  secao: {
    gap: space[10],
  },
  cartaoGrupo: {
    backgroundColor: color.surface.card,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[12],
    paddingHorizontal: space[16],
    paddingVertical: space[14],
    minHeight: 56,
  },
  linhaPressionada: {
    backgroundColor: color.surface.default,
  },
  linhaEscalaPressionada: {
    transform: [{ scale: 0.985 }],
  },
  setaPressionada: {
    transform: [{ translateX: 2 }],
  },
  linhaTexto: {
    flex: 1,
    gap: space[2],
  },
  divisor: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.border.subtle,
    marginHorizontal: space[16],
  },
  textoPerigoso: {
    color: color.status.destructive,
  },
  rodape: {
    lineHeight: 19,
  },
});
