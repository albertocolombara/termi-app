import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutRectangle } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FILTROS_PLUS_INICIAIS, temFiltroPlus, type FiltroDeLuz, type FiltrosPlus } from '@/domain/voos/filtrosDePartidas';
import type { FiltroDeRegiao } from '@/domain/voos/regioes';
import { BottomSheet, Button, Checkbox, Chip, color, effects, Icon, IconButton, ListOption, Plus, radius, screenGutter, SegmentedControl, space, Text } from '@/ds';
import { motion } from '@/ds/motion';
import { t, type ChaveDeTexto } from '@/i18n';

const ROTULO: Record<FiltroDeRegiao, ChaveDeTexto> = {
  qualquer: 'partidas.qualquerLugar',
  europa: 'partidas.europa',
  'america-do-norte': 'partidas.americaDoNorte',
  'america-do-sul': 'partidas.americaDoSul',
  asia: 'partidas.asia',
  'oriente-medio': 'partidas.orienteMedio',
  oceania: 'partidas.oceania',
  africa: 'partidas.africa',
};

const OPCOES_DE_LUZ: readonly [FiltroDeLuz, ChaveDeTexto][] = [
  ['qualquer', 'partidas.qualquerLuz'],
  ['dia', 'partidas.luzDia'],
  ['crepusculo', 'partidas.luzCrepusculo'],
  ['noite', 'partidas.luzNoite'],
];

type PosicoesDosChips = { regiao: LayoutRectangle; filtros: LayoutRectangle };

type FiltrosDePartidasProps = {
  regioes: FiltroDeRegiao[];
  regiao: FiltroDeRegiao;
  filtrosPlus: FiltrosPlus;
  quantidadeDeVoos: number;
  passaporte: 'pronto' | 'carregando' | 'erro';
  plus: boolean;
  onRegiao: (regiao: FiltroDeRegiao) => void;
  onAlterarFiltrosPlus: (alteracoes: Partial<FiltrosPlus>) => void;
  onRecarregarPassaporte: () => void;
  onAbrirPlus: () => void;
};

const LARGURA_MAXIMA_MENU = 248;
const ENTRADA_AVISO_SEM_VOOS = FadeIn.duration(motion.duration.short3)
  .easing(motion.easing.easeOut)
  .reduceMotion(ReduceMotion.System);

export function FiltrosDePartidas({ regioes, regiao, filtrosPlus, quantidadeDeVoos, passaporte, plus, onRegiao, onAlterarFiltrosPlus, onRecarregarPassaporte, onAbrirPlus }: FiltrosDePartidasProps) {
  const linha = useRef<ComponentRef<typeof View>>(null);
  const posicoes = useRef<Partial<PosicoesDosChips>>({});
  const reabrirFiltros = useRef(false);
  const [controleAberto, setControleAberto] = useState<PosicoesDosChips | 'filtros' | null>(null);
  const filtrosAbertos = controleAberto === 'filtros';
  const filtroPlusAtivo = temFiltroPlus(filtrosPlus);
  const menu = filtrosAbertos ? null : controleAberto;
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  function abrirRegiao() {
    const view = linha.current;
    view?.measureInWindow((x, y, largura) => {
      const { regiao, filtros } = posicoes.current;
      if (view !== linha.current || largura <= 0 || !regiao || !filtros) return;
      // As medidas dos chips são relativas à linha. O menu usa as coordenadas da janela.
      setControleAberto((atual) => atual === 'filtros' ? atual : {
        regiao: { ...regiao, x: x + regiao.x, y: y + regiao.y },
        filtros: { ...filtros, x: x + filtros.x, y: y + filtros.y },
      });
    });
  }

  useFocusEffect(useCallback(() => {
    if (reabrirFiltros.current) {
      reabrirFiltros.current = false;
      setControleAberto('filtros');
    }
  }, []));

  function fechar() {
    setControleAberto(null);
  }

  function abrirPlus() {
    fechar();
    reabrirFiltros.current = true;
    onAbrirPlus();
  }

  function aplicarFiltro(alteracoes: Partial<FiltrosPlus>) {
    if (!plus) return abrirPlus();
    onAlterarFiltrosPlus(alteracoes);
  }

  const descPaisNovo = !plus || passaporte === 'pronto'
    ? 'partidas.paisNovoDescricao'
    : passaporte === 'carregando' ? 'partidas.carregandoPassaporte' : 'partidas.erroPassaporte';
  const marcaPlus = plus ? undefined : <Plus tamanho="pequeno" />;
  const semVoos = quantidadeDeVoos === 0;
  const rodape = semVoos
    ? t('partidas.voltarAsPartidas')
    : quantidadeDeVoos === 1 ? t('partidas.verUmVoo') : t('partidas.verVoos', { quantidade: quantidadeDeVoos });

  function tocarFora(x: number, y: number) {
    if (!menu) return;
    const alvo = menu.filtros;
    const tocouNoChip = x >= alvo.x && x <= alvo.x + alvo.width && y >= alvo.y && y <= alvo.y + alvo.height;
    setControleAberto(tocouNoChip ? 'filtros' : null);
  }

  const ancora = menu?.regiao;
  const limiteEsquerdo = insets.left + screenGutter;
  const limiteDireito = width - insets.right - screenGutter;
  const larguraMenu = Math.min(LARGURA_MAXIMA_MENU, limiteDireito - limiteEsquerdo);
  const margemVertical = space[4];
  const topoAbaixo = ancora ? ancora.y + ancora.height + margemVertical : 0;
  const baseAcima = ancora ? ancora.y - margemVertical : 0;
  const espacoAbaixo = height - insets.bottom - margemVertical - topoAbaixo;
  const espacoAcima = baseAcima - insets.top - margemVertical;
  const linhasVisiveis = Math.min(regioes.length, 3);
  const abreAcima = espacoAbaixo < linhasVisiveis * space[48] + space[8] && espacoAcima > espacoAbaixo;

  return (
    <>
      <View ref={linha} collapsable={false} style={styles.linha}>
        <View style={styles.regiao} onLayout={(e) => { posicoes.current.regiao = e.nativeEvent.layout; }}>
          <Chip
            label={t(ROTULO[regiao])}
            selected={regiao !== 'qualquer'}
            expanded={!!menu}
            leading={<Icon name="globe" size={space[16]} />}
            trailing={<SetaDeMenu aberto={!!menu} />}
            onPress={abrirRegiao}
          />
        </View>
        <View onLayout={(e) => { posicoes.current.filtros = e.nativeEvent.layout; }}>
          <Chip
            label={t('partidas.filtros')}
            selected={filtroPlusAtivo}
            expanded={filtrosAbertos}
            leading={
              <Icon
                name="settings"
                size={space[16]}
                color={filtroPlusAtivo || filtrosAbertos ? color.text.primary : color.text.tertiary}
              />
            }
            onPress={() => setControleAberto('filtros')}
          />
        </View>
      </View>
      {ancora ? (
        <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={fechar}>
          <View style={styles.modal} accessibilityViewIsModal>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('comum.fechar')}
              style={StyleSheet.absoluteFill}
              onPress={(e) => tocarFora(e.nativeEvent.locationX, e.nativeEvent.locationY)}
            />
            <View style={[styles.menu, {
              width: larguraMenu,
              left: Math.max(limiteEsquerdo, Math.min(ancora.x, limiteDireito - larguraMenu)),
              maxHeight: Math.max(0, abreAcima ? espacoAcima : espacoAbaixo),
            }, abreAcima ? { bottom: height - baseAcima } : { top: topoAbaixo }]}>
              <ScrollView bounces={false}>
                {regioes.map((opcao) => (
                  <ListOption
                    key={opcao}
                    compact
                    title={t(ROTULO[opcao])}
                    selected={regiao === opcao}
                    onPress={() => {
                      fechar();
                      onRegiao(opcao);
                    }}
                  />
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
      <BottomSheet
        visible={filtrosAbertos}
        onClose={fechar}
        title={t('partidas.filtros')}
        headerRight={<IconButton icon="fechar" accessibilityLabel={t('comum.fechar')} onPress={fechar} />}
        footer={(
          <View style={styles.rodape}>
            {plus ? (
              <Button
                variant="link"
                size="small"
                label={t('partidas.limpar')}
                disabled={!filtroPlusAtivo}
                onPress={() => aplicarFiltro(FILTROS_PLUS_INICIAIS)}
              />
            ) : null}
            <Button label={rodape} size="medium" icon={null} onPress={fechar} style={styles.acaoPrincipal} />
          </View>
        )}
      >
        <View style={styles.grupos}>
          <View style={styles.grupo}>
            <Text variant="Label/Strong 14" accessibilityRole="header">{t('partidas.colecao')}</Text>
            <View style={styles.colecao}>
              <ListOption
                compact
                icon="faltandoNaMala"
                title={t('partidas.faltandoNaMala')}
                titleAccessory={marcaPlus}
                description={t('partidas.faltandoNaMalaDescricao')}
                selected={filtrosPlus.mala}
                accessibilityRole={plus ? 'checkbox' : 'button'}
                trailing={plus ? <Checkbox checked={filtrosPlus.mala} /> : null}
                onPress={() => aplicarFiltro({ mala: !filtrosPlus.mala })}
              />
              <View style={styles.divisor} />
              <ListOption
                compact
                icon="paisNovoNoPassaporte"
                title={t('partidas.paisNovo')}
                titleAccessory={marcaPlus}
                description={t(descPaisNovo)}
                selected={filtrosPlus.paisNovo}
                accessibilityRole={plus && passaporte === 'pronto' ? 'checkbox' : 'button'}
                disabled={plus && passaporte === 'carregando'}
                trailing={plus && passaporte === 'pronto' ? <Checkbox checked={filtrosPlus.paisNovo} /> : null}
                onPress={() => {
                  if (plus && passaporte === 'erro') return onRecarregarPassaporte();
                  aplicarFiltro({ paisNovo: !filtrosPlus.paisNovo });
                }}
              />
            </View>
          </View>
          {plus ? (
            <View style={styles.grupo}>
              <View style={styles.tituloComIcone}>
                <Icon name="luzNaJanela" size={space[20]} />
                <Text variant="Label/Strong 14" accessibilityRole="header">{t('partidas.luzNaJanela')}</Text>
              </View>
              <SegmentedControl
                compact={(limiteDireito - limiteEsquerdo) / fontScale < 338 ? 'grid' : 'row'}
                accessibilityLabel={t('partidas.luzNaJanela')}
                segments={OPCOES_DE_LUZ.map(([value, chave]) => ({ value, label: t(chave) }))}
                value={filtrosPlus.luz}
                onChange={(luz) => aplicarFiltro({ luz })}
              />
            </View>
          ) : (
            <ListOption
              compact
              icon="luzNaJanela"
              title={t('partidas.luzNaJanela')}
              titleAccessory={marcaPlus}
              description={t('partidas.luzNaJanelaDescricao')}
              surface={color.surface.sheetOption}
              accessibilityRole="button"
              trailing={null}
              onPress={abrirPlus}
            />
          )}
          {/* O texto invisível reserva a mesma altura em qualquer idioma ou tamanho de fonte. */}
          <Animated.View
            key={semVoos ? 'sem-voos' : 'com-voos'}
            entering={semVoos ? ENTRADA_AVISO_SEM_VOOS : undefined}
            style={semVoos ? undefined : styles.avisoOculto}
            accessibilityElementsHidden={!semVoos}
            importantForAccessibility={semVoos ? 'auto' : 'no-hide-descendants'}
          >
            <Text variant="Body/Small 13" tone="tertiary" accessibilityLiveRegion={semVoos ? 'polite' : 'none'}>
              {t('partidas.semVoosNaSelecao')}
            </Text>
          </Animated.View>
        </View>
      </BottomSheet>
    </>
  );
}

function SetaDeMenu({ aberto }: { aberto: boolean }) {
  return (
    <View style={aberto ? styles.setaCima : styles.setaBaixo}>
      <Icon name="chevronRight" size={space[12]} />
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: space[8], paddingHorizontal: screenGutter },
  regiao: { flexShrink: 1 },
  modal: { flex: 1 },
  menu: {
    position: 'absolute',
    padding: space[4],
    borderRadius: radius['2xl'],
    backgroundColor: color.bg.sheet,
    ...effects['Shadow/Floating Card'],
  },
  setaCima: { transform: [{ rotate: '-90deg' }] },
  setaBaixo: { transform: [{ rotate: '90deg' }] },
  grupos: { gap: space[16] },
  grupo: { gap: space[8] },
  colecao: { backgroundColor: color.surface.sheetOption, borderRadius: radius.xl, overflow: 'hidden' },
  divisor: { height: StyleSheet.hairlineWidth, backgroundColor: color.border.subtle },
  tituloComIcone: { flexDirection: 'row', alignItems: 'center', gap: space[6] },
  avisoOculto: { opacity: 0 },
  rodape: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  acaoPrincipal: { flex: 1 },
});
