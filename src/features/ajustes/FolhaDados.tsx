/**
 * Exportar ou apagar meus dados (Ajustes › Conta e privacidade; UC-16, RF-45, LGPD).
 * Bottom sheet v4 Clean: ações em linhas limpas com ícone e divisor hairline, e confirmação dedicada.
 */
import { useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Directory } from 'expo-file-system';
import { Storage } from 'expo-sqlite/kv-store';
import { useSQLiteContext } from 'expo-sqlite';
import { useQueryClient } from '@tanstack/react-query';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { apagarDados, exportarDados, nomeDoArquivo } from '@/data/privacidade/dados';
import { BottomSheet, Button, color, HoldToConfirmButton, Icon, InfoBanner, radius, space, Text } from '@/ds';
import { motion, timing } from '@/ds/motion';
import { t } from '@/i18n';
import { cancelarAvisos } from '@/services/avisos';
import { useClasse } from '@/services/compras';

/** Chaves do aparelho ligadas ao voo em andamento (as preferências ficam). */
const CHAVES_DO_VOO = ['servico.voltouAoFoco'];
const ENTRADA_DO_RESULTADO = { ...timing(motion.duration.short3), easing: motion.easing.easeOut };

type Estado = { tipo: 'escolha' | 'confirmar' | 'erroExportar' | 'erroApagar' } | { tipo: 'exportado'; arquivo: string };

export function FolhaDados({ visivel, onFechar }: { visivel: boolean; onFechar: () => void }) {
  const db = useSQLiteContext();
  const qc = useQueryClient();
  const plus = useClasse() === 'primeira';
  const [estado, setEstado] = useState<Estado>({ tipo: 'escolha' });
  const [ocupado, setOcupado] = useState(false);
  const reduzirMovimento = useReducedMotion();
  const opacidadeDoResultado = useSharedValue(1);
  const estiloDoResultado = useAnimatedStyle(() => ({ opacity: opacidadeDoResultado.get() }));

  useLayoutEffect(() => {
    if (!visivel || reduzirMovimento || (estado.tipo !== 'exportado' && estado.tipo !== 'erroExportar')) return;
    opacidadeDoResultado.set(0.65);
    opacidadeDoResultado.set(withTiming(1, ENTRADA_DO_RESULTADO));
  }, [estado, opacidadeDoResultado, reduzirMovimento, visivel]);

  const fechar = () => {
    setEstado({ tipo: 'escolha' });
    onFechar();
  };

  const exportar = async () => {
    setOcupado(true);
    setEstado({ tipo: 'escolha' });
    try {
      const pasta = await Directory.pickDirectoryAsync().catch((erro: unknown) => {
        if (String(erro).toLowerCase().includes('cancel')) return null;
        throw erro;
      });
      if (!pasta) return;
      const dados = await exportarDados(db, Date.now(), Constants.expoConfig?.version ?? null);
      const nome = nomeDoArquivo(Date.now());
      const arquivo = pasta.createFile(nome, 'application/json');
      await arquivo.write(JSON.stringify(dados, null, 2));
      setEstado({ tipo: 'exportado', arquivo: arquivo.name });
    } catch {
      setEstado({ tipo: 'erroExportar' });
    } finally {
      setOcupado(false);
    }
  };

  const apagar = async () => {
    setOcupado(true);
    try {
      await apagarDados(db);
      await cancelarAvisos().catch(() => {});
      for (const chave of CHAVES_DO_VOO) {
        try {
          Storage.removeItemSync(chave);
        } catch {
          // segue: a chave pode não existir
        }
      }
      qc.clear();
      fechar();
      router.dismissAll();
      router.replace('/');
    } catch {
      setEstado({ tipo: 'erroApagar' });
    } finally {
      setOcupado(false);
    }
  };

  if (estado.tipo === 'confirmar') {
    return (
      <BottomSheet
        visible={visivel}
        onClose={() => { if (!ocupado) fechar(); }}
        title={t('dados.confirmarTitulo')}
        subtitle={t('dados.confirmarTexto')}
        footer={
          <View style={{ gap: space[8] }}>
            <HoldToConfirmButton
              icon="excluir"
              label={t('dados.apagarTudo')}
              holdingLabel={t('dados.segureParaApagar')}
              loading={ocupado}
              loadingLabel={t('dados.apagando')}
              onConfirm={apagar}
            />
            <Button variant="secondary" size="medium" icon={null} label={t('dados.cancelar')} disabled={ocupado} onPress={() => setEstado({ tipo: 'escolha' })} />
          </View>
        }
      >
        <View style={{ gap: space[12] }}>
          <View style={styles.notaCard}>
            <Icon name="info" size={18} color={color.text.tertiary} />
            <Text variant="Body/Small 13" tone="secondary" style={{ flex: 1 }}>
              {t('dados.ficam')}
            </Text>
          </View>
          {plus ? <InfoBanner message={t('dados.assinatura')} /> : null}
        </View>
      </BottomSheet>
    );
  }

  const resultadoDaExportacao = estado.tipo === 'exportado'
    ? t('dados.exportado', { arquivo: estado.arquivo })
    : estado.tipo === 'erroExportar' ? t('dados.erroExportar') : null;

  return (
    <BottomSheet visible={visivel} onClose={fechar} title={t('dados.titulo')} subtitle={t('dados.subtitulo')}>
      <View>
        <View accessibilityLiveRegion="polite">
          {resultadoDaExportacao ? (
            <Animated.View style={[styles.resultado, estiloDoResultado]}>
              <InfoBanner message={resultadoDaExportacao} />
            </Animated.View>
          ) : null}
        </View>
        {estado.tipo === 'erroApagar' ? (
          <View style={styles.resultado}><InfoBanner message={t('dados.erroApagar')} /></View>
        ) : null}

        <View style={styles.cartao}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dados.exportar')}
            accessibilityHint={t('dados.exportarTexto')}
            disabled={ocupado}
            onPress={exportar}
            style={({ pressed }) => [styles.linha, pressed && { opacity: 0.78 }]}
          >
            <View style={styles.iconeWrap}>
              <Icon name="logbook" size={18} color={color.text.primary} />
            </View>
            <View style={{ flex: 1, gap: space[2] }}>
              <Text variant="Body/Large Medium 16" style={styles.tituloLinha}>
                {ocupado ? t('dados.exportando') : t('dados.exportar')}
              </Text>
              <Text variant="Caption/Regular 12" tone="tertiary">
                {t('dados.exportarTexto')}
              </Text>
            </View>
            {ocupado ? <ActivityIndicator size="small" color={color.text.secondary} /> : <Icon name="chevronRight" size={16} color={color.text.tertiary} />}
          </Pressable>

          <View style={styles.divisor} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('dados.apagar')}
            accessibilityHint={t('dados.apagarDescricao')}
            disabled={ocupado}
            onPress={() => setEstado({ tipo: 'confirmar' })}
            style={({ pressed }) => [styles.linha, pressed && { opacity: 0.78 }]}
          >
            <View style={[styles.iconeWrap, styles.iconeDestrutivo]}>
              <Icon name="excluir" size={18} color={color.status.destructive} />
            </View>
            <View style={{ flex: 1, gap: space[2] }}>
              <Text variant="Body/Large Medium 16" style={[styles.tituloLinha, { color: color.status.destructive }]}>
                {t('dados.apagar')}
              </Text>
              <Text variant="Caption/Regular 12" tone="tertiary">
                {t('dados.apagarDescricao')}
              </Text>
            </View>
            <Icon name="chevronRight" size={16} color={color.status.destructive} />
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  resultado: { marginBottom: space[12] },
  cartao: {
    borderRadius: radius.card,
    backgroundColor: color.bg.app,
    paddingHorizontal: space[14],
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    paddingVertical: space[14],
  },
  iconeWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.surface.sunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeDestrutivo: {
    backgroundColor: color.status.destructiveContainer,
  },
  tituloLinha: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  divisor: { height: StyleSheet.hairlineWidth, backgroundColor: color.border.subtle },
  notaCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[10],
    padding: space[14],
    borderRadius: radius.card,
    backgroundColor: color.bg.app,
  },
});
