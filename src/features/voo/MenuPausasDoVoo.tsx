import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cubicBezier, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { SessaoGravada } from '@/data/sessoes/repositorio';
import { useSalvarPausas } from '@/data/sessoes/useSessaoEmAndamento';
import { ajustarPausas, janelaParaAjuste, maximoDePausas, type DuracaoDaPausa } from '@/domain/sessao/pausas';
import { Button, color, Icon, radius, screenGutter, space, Text } from '@/ds';
import { motion, timing } from '@/ds/motion';
import { t } from '@/i18n';
import { horaLocal } from './formato';

type Props = {
  sessao: SessaoGravada;
  agora: number;
  alturaRodape: number;
  centroDaXicara: number;
  emPausa: boolean;
  voltarAoFoco: () => void;
  fechar: () => void;
};

const ENTRADA = { ...timing(motion.duration.short3), easing: motion.easing.easeOut };
const SAIDA = { ...timing(motion.duration.short3), easing: motion.easing.emphasizedAccelerate };
const TOQUE = {
  transitionProperty: 'transform',
  transitionDuration: motion.duration.press,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as const;

export function MenuPausasDoVoo({ sessao, agora, alturaRodape, centroDaXicara, emPausa, voltarAoFoco, fechar }: Props) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const bottom = insets.bottom + space[20] + alturaRodape + space[4];
  const right = insets.right + screenGutter;
  const largura = Math.min(240, width - insets.left - screenGutter - right);
  const origemX = Math.max(0, Math.min(largura, centroDaXicara - (width - right - largura)));
  const reduzir = useReducedMotion();
  const progresso = useSharedValue(reduzir ? 1 : 0);
  const estiloDoMenu = useAnimatedStyle(() => ({
    opacity: progresso.get(),
    transform: [{ scale: 0.97 + 0.03 * progresso.get() }],
  }));
  const estiloDoFundo = useAnimatedStyle(() => ({ opacity: progresso.get() }));
  const fechando = useRef(false);
  // Mantém a altura do painel enquanto "Voltar ao foco" já encerra a pausa.
  const [pausaAoFechar, setPausaAoFechar] = useState<boolean | null>(null);

  function fecharMenu() {
    if (fechando.current) return;
    fechando.current = true;
    if (reduzir) return fechar();
    setPausaAoFechar(emPausa);
    progresso.set(withTiming(0, SAIDA, (concluiu) => {
      if (concluiu) scheduleOnRN(fechar);
    }));
  }

  const decorrido = Math.max(0, (agora - sessao.embarcouEm) / 60_000);
  const janela = janelaParaAjuste(sessao.pausas, decorrido);
  return (
    <Modal
      transparent statusBarTranslucent navigationBarTranslucent animationType="none"
      onRequestClose={fecharMenu}
      onShow={() => {
        if (!fechando.current && !reduzir) progresso.set(withTiming(1, ENTRADA));
      }}
    >
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal pointerEvents={pausaAoFechar === null ? 'auto' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.fundo, estiloDoFundo]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={fecharMenu} accessible={false} />
        </Animated.View>
        <Animated.View style={[styles.menu, {
          bottom, right, width: largura, maxHeight: height - insets.top - bottom - space[8],
          transformOrigin: [origemX, '100%', 0],
        }, estiloDoMenu]}>
          <EditorDePausas
            key={janela.iniciadas.length}
            sessao={sessao}
            janela={janela}
            decorrido={decorrido}
            emPausa={pausaAoFechar ?? emPausa}
            fechar={fecharMenu}
            voltarAoFoco={() => {
              fecharMenu();
              voltarAoFoco();
            }}
          />
        </Animated.View>
      </View>
    </Modal>
  );
}

function EditorDePausas({ sessao, janela, decorrido, emPausa, fechar, voltarAoFoco }:
  Pick<Props, 'sessao' | 'emPausa' | 'fechar' | 'voltarAoFoco'> & { decorrido: number; janela: ReturnType<typeof janelaParaAjuste> }) {
  const salvar = useSalvarPausas(sessao);
  const { pausas, embarcouEm, tempoEscolhidoMin: total } = sessao;
  const { futuras, aPartirDe, iniciadas } = janela;
  const [quantidade, setQuantidade] = useState(futuras.length);
  const [duracao, setDuracao] = useState<DuracaoDaPausa>(() => {
    if (futuras.length) return futuras[0].fimMin - futuras[0].inicioMin === 3 ? 3 : 5;
    return maximoDePausas(total, aPartirDe, 5) ? 5 : 3;
  });
  // Com zero pausas o seletor de duração fica recolhido. Ao adicionar a primeira,
  // use 3 minutos se a opção de 5 já não couber no tempo restante.
  const duracaoParaAdicionar = quantidade === 0 && !maximoDePausas(total, aPartirDe, duracao) ? 3 : duracao;
  const previa = ajustarPausas(total, pausas, decorrido, quantidade, duracao);
  const horarios = previa?.slice(iniciadas.length).map(p => horaLocal(embarcouEm + p.inicioMin * 60_000));

  function aplicar() {
    if (!previa || salvar.isPending) return;
    if (previa === pausas) return fechar();
    const proximoInicio = Math.min(futuras[0]?.inicioMin ?? Infinity, previa[iniciadas.length]?.inicioMin ?? Infinity);
    const validoAte = Math.min(sessao.pousoPrevistoEm, embarcouEm + proximoInicio * 60_000);
    salvar.mutate({ pausas: previa, validoAte }, { onSuccess: fechar });
  }

  return (
    <ScrollView contentContainerStyle={styles.conteudo} bounces={false}>
      <View style={styles.linha}>
        <Text accessibilityRole="header" variant="Body/Large Medium 16" style={styles.rotulo}>{t('servico.titulo')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('comum.fechar')} hitSlop={6} onPress={fechar} style={styles.opcao}>
          <Icon name="fechar" size={14} />
        </Pressable>
      </View>
      <View style={styles.linha}>
        <Text variant="Body/Small 13" style={styles.rotulo}>{t(emPausa ? 'servico.proximasPausas' : 'servico.pausas')}</Text>
        <Opcao texto="−" rotulo={t('servico.remover')} desativada={quantidade === 0 || salvar.isPending} tocar={() => setQuantidade(quantidade - 1)} />
        <Text variant="Label/Medium 14" accessibilityLiveRegion="polite">{quantidade}</Text>
        <Opcao texto="+" rotulo={t('servico.adicionar')} desativada={quantidade >= maximoDePausas(total, aPartirDe, duracaoParaAdicionar) || salvar.isPending}
          tocar={() => { setDuracao(duracaoParaAdicionar); setQuantidade(quantidade + 1); }} />
      </View>
      {quantidade > 0 && (
        <View style={styles.linha}>
          <Text variant="Body/Small 13" style={styles.rotulo}>{t('servico.duracao')}</Text>
          {([3, 5] as const).map(min => (
            <Opcao key={min} texto={t('servico.minutos', { min })} selecionada={min === duracao}
              desativada={salvar.isPending || (duracao !== min && !ajustarPausas(total, pausas, decorrido, quantidade, min))}
              tocar={() => setDuracao(min)} />
          ))}
        </View>
      )}
      <Text variant="Caption/Regular 12" tone="tertiary" accessibilityLiveRegion="polite">
        {horarios?.join(' · ') || t(previa ? 'servico.semPausas' : 'servico.tempoInsuficiente')}
      </Text>
      {salvar.isError && <Text variant="Caption/Regular 12" accessibilityRole="alert">{t('servico.erroSalvar')}</Text>}
      <Button variant="primary" size="medium" icon={null} label={t('servico.aplicar')} loading={salvar.isPending} disabled={!previa} onPress={aplicar} />
      {emPausa && <Button variant="link" size="small" label={t('servico.voltarAoFoco')} onPress={voltarAoFoco} />}
    </ScrollView>
  );
}

function Opcao({ texto, rotulo, selecionada, desativada, tocar }: {
  texto: string; rotulo?: string; selecionada?: boolean; desativada?: boolean; tocar: () => void;
}) {
  const reduzir = useReducedMotion();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo ?? texto} accessibilityState={{ selected: selecionada, disabled: desativada }}
      hitSlop={{ top: 4, bottom: 4, left: 3, right: 3 }} disabled={desativada} onPress={tocar}>
      {({ pressed }) => (
        <Animated.View style={[
          styles.opcao,
          selecionada && styles.ativa,
          desativada && styles.desativada,
          reduzir && pressed && !desativada && styles.toqueReduzido,
          !reduzir && [TOQUE, { transform: [{ scale: pressed && !desativada ? 0.97 : 1 }] }],
        ]}>
          <Text variant="Caption/Medium 12" tone={selecionada ? 'accent' : 'primary'}>{texto}</Text>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fundo: { backgroundColor: color.surface.sunken },
  menu: { position: 'absolute', borderRadius: radius.cta, backgroundColor: color.bg.sheet, borderWidth: 1, borderColor: color.border.subtle },
  conteudo: { padding: space[12], gap: space[10] },
  linha: { flexDirection: 'row', alignItems: 'center', gap: space[6] },
  rotulo: { flex: 1 },
  opcao: { minWidth: 42, minHeight: space[40], borderRadius: radius.tile, paddingHorizontal: space[6], alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface.strong },
  ativa: { backgroundColor: color.accent.container, borderColor: color.accent.default, borderWidth: 1 },
  desativada: { opacity: 0.4 },
  toqueReduzido: { opacity: 0.8 },
});
