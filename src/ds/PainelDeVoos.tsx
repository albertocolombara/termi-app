/**
 * Painel de partidas (Figma: "Painel de voos/Linha" e o cabeçalho da tabela em "02 · Partidas").
 * Só aparência: quem usa decide os voos e o que acontece no toque.
 * O Figma usa a Geist Pixel "Square" nas linhas; o app só embute a forma Grid (DESIGN.md, 19/11/2026).
 */
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Cauda } from './bandeiras/Cauda';
import { Letreiro, useAlternancia } from './Letreiro';
import { useStateProgress } from './motion';
import { Skeleton } from './Skeleton';
import { Text } from './Text';
import { TextoCorrido } from './TextoCorrido';
import { color as C, fontFamily, radius, space } from './tokens';

const pixel = (tamanho: number) => ({ fontFamily: fontFamily.pixel, fontSize: tamanho, letterSpacing: -0.03 * tamanho });

export function CabecalhoDoPainel({ voo, destino, tempo }: { voo: string; destino: string; tempo: string }) {
  return (
    <View style={styles.cabecalho}>
      <View style={styles.colunas}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text variant="Caption/Regular 12" tone="muted" style={{ width: LARGURA_DO_VOO, fontSize: 11.5 }}>
            {voo}
          </Text>
          <Text variant="Caption/Regular 12" tone="muted" style={{ fontSize: 11.5 }}>
            {destino}
          </Text>
        </View>
        <Text variant="Caption/Regular 12" tone="muted" style={{ fontSize: 11.5 }}>
          {tempo}
        </Text>
      </View>
    </View>
  );
}

export type LinhaDoPainelProps = {
  codigo: string;
  companhia: string | null;
  pais: string | null;
  destino: string;
  /** Rota curta ("BCN → LHR"). A linha de baixo do voo alterna entre a companhia e a rota. */
  rota?: string;
  tempo: string;
  alternado?: boolean;
  selecionado?: boolean;
  /** Sugestão do dial: rota e companhia junto da cauda, com o tempo à direita. */
  compacto?: boolean;
  accessibilityLabel: string;
  /** Uma linha de exemplo, sem ação, usa a mesma aparência do painel. */
  onPress?: () => void;
};

export const LinhaDoPainel = memo(function LinhaDoPainel(p: LinhaDoPainelProps) {
  const linha = [
    styles.linha,
    { backgroundColor: p.alternado ? C.painel.linhaAlternada : C.painel.linha },
    p.selecionado && { backgroundColor: C.surface.default },
  ];
  const conteudo = (
      <View style={styles.colunas}>
        <View style={[styles.identificacao, p.compacto && styles.identificacaoCompacta]}>
          <Cauda pais={p.pais} />
          <View style={p.compacto ? styles.textoCompacto : { width: LARGURA_DO_TEXTO, gap: 2 }}>
            <Text variant="Label/Medium 14" style={{ fontSize: 13, lineHeight: 16 }} numberOfLines={1}>
              {p.compacto ? p.rota : p.codigo}
            </Text>
            <LinhaQueAlterna companhia={p.companhia} rota={p.compacto ? undefined : p.rota} />
          </View>
        </View>
        {p.compacto ? null : (
          <View style={{ flex: 1 }}>
            <Letreiro texto={p.destino} style={[pixel(17), { color: C.text.accent }]} correr />
          </View>
        )}
        <Text variant="Body/Large Medium 16" style={{ fontSize: 16, letterSpacing: 0, fontVariant: ['tabular-nums'] }}>
          {p.tempo}
        </Text>
      </View>
  );
  if (!p.onPress) return <View style={linha} accessible accessibilityLabel={p.accessibilityLabel}>{conteudo}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.accessibilityLabel}
      accessibilityState={{ selected: !!p.selecionado }}
      onPress={p.onPress}
      style={({ pressed }) => [linha, pressed && { backgroundColor: C.surface.default }]}
    >
      {conteudo}
    </Pressable>
  );
});

/** Skeleton com a mesma geometria da `LinhaDoPainel` enquanto a lista de partidas carrega. */
export function LinhaDoPainelSkeleton({ alternado, larguraDestino = '72%' }: { alternado?: boolean; larguraDestino?: `${number}%` }) {
  return (
    <View style={[styles.linha, { backgroundColor: alternado ? C.painel.linhaAlternada : C.painel.linha }]}>
      <View style={styles.colunas}>
        <View style={styles.identificacao}>
          <Skeleton width={36} height={36} borderRadius={radius.md} />
          <View style={{ width: LARGURA_DO_TEXTO, gap: 6 }}>
            <Skeleton width={56} height={13} borderRadius={radius.sm} />
            <Skeleton width={76} height={10} borderRadius={radius.sm} />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Skeleton width={larguraDestino} height={16} borderRadius={radius.sm} />
        </View>
        <Skeleton width={46} height={16} borderRadius={radius.sm} />
      </View>
    </View>
  );
}

/**
 * Companhia e rota se revezam a cada 6 s, todas as linhas juntas, com um fade (pedido do Alberto,
 * build-26). Nome de companhia que não cabe corre para o lado enquanto está à vista.
 */
function LinhaQueAlterna({ companhia, rota }: { companhia: string | null; rota?: string }) {
  const temAs2 = !!companhia && !!rota;
  const i = useAlternancia(6000, temAs2 ? 2 : 1);
  const mostraRota = temAs2 ? i === 1 : !companhia;
  const p = useStateProgress(mostraRota, 400);
  const estiloCompanhia = useAnimatedStyle(() => ({ opacity: 1 - p.get() }));
  const estiloRota = useAnimatedStyle(() => ({ opacity: p.get() }));
  const estilo = { fontFamily: fontFamily.sans, fontSize: 11, lineHeight: 14, color: C.text.tertiary };
  if (!companhia && !rota) return null;
  return (
    <View style={styles.revezamento}>
      {companhia ? (
        <Animated.View style={[StyleSheet.absoluteFill, estiloCompanhia]} importantForAccessibility={mostraRota ? 'no-hide-descendants' : 'auto'}>
          <TextoCorrido texto={companhia} style={estilo} ativo={!mostraRota} />
        </Animated.View>
      ) : null}
      {rota ? (
        <Animated.View style={[StyleSheet.absoluteFill, estiloRota]} importantForAccessibility={mostraRota ? 'auto' : 'no-hide-descendants'}>
          <Text style={estilo} numberOfLines={1}>
            {rota}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Coluna do voo: cauda (36) + espaço (10) + texto. O texto ficou mais estreito para sobrar espaço ao destino. */
const LARGURA_DO_TEXTO = 88;
const LARGURA_DO_VOO = 36 + 10 + LARGURA_DO_TEXTO + 12;

const styles = StyleSheet.create({
  cabecalho: {
    paddingHorizontal: space[16],
    paddingVertical: space[8],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: C.border.default,
  },
  colunas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[12], maxWidth: 380, width: '100%', alignSelf: 'center' },
  linha: { paddingHorizontal: space[16], paddingVertical: space[10], minHeight: 56 },
  identificacao: { flexDirection: 'row', alignItems: 'center', gap: space[10], height: 36 },
  identificacaoCompacta: { flex: 1 },
  textoCompacto: { flex: 1, gap: space[2] },
  // Altura de uma linha do pixel 12, para as duas camadas do revezamento ficarem no mesmo lugar.
  revezamento: { height: 16 },
});
