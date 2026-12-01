import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutRectangle } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { FiltroDeRegiao } from '@/domain/voos/regioes';
import { BottomSheet, Checkbox, Chip, color, effects, Icon, ListOption, Plus, radius, screenGutter, space } from '@/ds';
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

type PosicoesDosChips = { regiao: LayoutRectangle; filtros: LayoutRectangle };

type FiltrosDePartidasProps = {
  regioes: FiltroDeRegiao[];
  regiao: FiltroDeRegiao;
  malaAtiva: boolean;
  plus: boolean;
  onRegiao: (regiao: FiltroDeRegiao) => void;
  onFiltroMala: () => void;
};

const LARGURA_MAXIMA_MENU = 248;

export function FiltrosDePartidas({ regioes, regiao, malaAtiva, plus, onRegiao, onFiltroMala }: FiltrosDePartidasProps) {
  const linha = useRef<ComponentRef<typeof View>>(null);
  const posicoes = useRef<Partial<PosicoesDosChips>>({});
  const reabrirFiltros = useRef(false);
  const [controleAberto, setControleAberto] = useState<PosicoesDosChips | 'filtros' | null>(null);
  const filtrosAbertos = controleAberto === 'filtros';
  const menu = filtrosAbertos ? null : controleAberto;
  const { width, height } = useWindowDimensions();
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

  const fechar = () => setControleAberto(null);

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
            selected={malaAtiva}
            expanded={filtrosAbertos}
            leading={
              <Icon
                name="settings"
                size={space[16]}
                color={malaAtiva || filtrosAbertos ? color.text.primary : color.text.tertiary}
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
      <BottomSheet visible={filtrosAbertos} onClose={fechar} title={t('partidas.filtros')}>
        <ListOption
          compact
          icon="faltandoNaMala"
          title={t('partidas.faltandoNaMala')}
          titleAccessory={plus ? undefined : <Plus tamanho="pequeno" />}
          description={t('partidas.faltandoNaMalaDescricao')}
          selected={malaAtiva}
          surface={color.surface.sheetOption}
          accessibilityRole={plus ? 'checkbox' : 'button'}
          trailing={plus ? <Checkbox checked={malaAtiva} /> : null}
          onPress={() => {
            fechar();
            reabrirFiltros.current = !plus;
            onFiltroMala();
          }}
        />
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
});
