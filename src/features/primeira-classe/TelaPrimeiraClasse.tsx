/**
 * P1 · Plus (paywall padrão, Figma 920:15624 · seção 09 · Paywall). PRD: RN-19, RN-20, RN-21; RF-25.
 *
 * Em voo, abre pelo toque do usuário (ex.: vista ou som com cadeado). O voo segue no horário
 * com o paywall aberto e o X volta para onde o usuário estava.
 *
 * Carrossel extensível: novos slides de benefícios entram no array `BENEFICIOS` abaixo com sua
 * ilustração otimizada em `assets/paywall/` e modo de enquadramento.
 *
 * A compra de verdade entra com o RevenueCat (Fase 4). Até lá, em builds de teste, o botão liga o
 * Plus de teste (`services/compras`); em produção, o botão fica desligado.
 */
import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import { router } from 'expo-router';
import Animated, {
  Extrapolation,
  interpolate,
  ReduceMotion,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mostrarFerramentasDev } from '@/config/env';
import {
  AVISO_ANTES_DA_COBRANCA_DIAS,
  DIAS_GRATIS,
  economiaDoAnual,
  emReais,
  PLANOS,
  PRECO_CENTAVOS,
  type Plano,
} from '@/domain/compras/planos';
import { BottomSheet, Button, color, IconButton, IndicadorDePaginas, PaywallPlano, Plus, screenGutter, space, Text } from '@/ds';
import { motion } from '@/ds/motion';
import { t, type ChaveDeTexto } from '@/i18n';
import { useTrocarClasseDeTeste } from '@/services/compras';

type Beneficio = {
  id: string;
  titulo: ChaveDeTexto;
  texto: ChaveDeTexto;
  imagem: ImageSourcePropType;
  modo: 'celular-topo' | 'celular-baixo' | 'colecao' | 'contida' | 'integral';
  escalaImagem?: number;
  soParaTeste?: boolean;
};

/**
 * Slides do carrossel de benefícios do Plus (Figma 09 · Paywall).
 * Para adicionar novos benefícios no futuro, basta incluir um item aqui.
 */
const TODOS_OS_BENEFICIOS: Beneficio[] = [
  {
    id: 'vistas',
    titulo: 'primeiraClasse.vistasTitulo',
    texto: 'primeiraClasse.vistasTexto',
    imagem: require('../../../assets/paywall/vistas.webp'),
    modo: 'celular-topo',
  },
  {
    id: 'colecao',
    titulo: 'primeiraClasse.colecaoTitulo',
    texto: 'primeiraClasse.colecaoTexto',
    imagem: require('../../../assets/paywall/colecao.webp'),
    modo: 'colecao',
  },
  {
    id: 'sons',
    titulo: 'primeiraClasse.sonsTitulo',
    texto: 'primeiraClasse.sonsTexto',
    imagem: require('../../../assets/paywall/sons.webp'),
    modo: 'celular-baixo',
  },
  {
    id: 'voos-longos',
    titulo: 'primeiraClasse.voosLongosTitulo',
    texto: 'primeiraClasse.voosLongosTexto',
    imagem: require('../../../assets/paywall/voos-longos.webp'),
    modo: 'contida',
  },
  {
    id: 'bloqueio-de-apps',
    titulo: 'primeiraClasse.bloqueioDeAppsTitulo',
    texto: 'primeiraClasse.bloqueioDeAppsEmTeste',
    imagem: require('../../../assets/paywall/bloqueio-de-apps.webp'),
    modo: 'integral',
    escalaImagem: 1.1,
    soParaTeste: true,
  },
  {
    id: 'rendimentos-em-dobro',
    titulo: 'primeiraClasse.rendimentosEmDobroTitulo',
    texto: 'primeiraClasse.rendimentosEmDobroTexto',
    imagem: require('../../../assets/paywall/rendimentos-em-dobro.webp'),
    modo: 'integral',
    escalaImagem: 1.05 * 1.1,
  },
  {
    id: 'estatisticas-e-filtros',
    titulo: 'primeiraClasse.estatisticasEFiltrosTitulo',
    texto: 'primeiraClasse.estatisticasEFiltrosTexto',
    imagem: require('../../../assets/paywall/estatisticas-e-filtros.webp'),
    modo: 'integral',
    escalaImagem: 1.05 * 1.1,
  },
];

// RN-23: o bloqueio de apps só pode ser anunciado na versão pública após a aprovação do teste na Play.
const BENEFICIOS = TODOS_OS_BENEFICIOS.filter((beneficio) => mostrarFerramentasDev || !beneficio.soParaTeste);

/** Passa sozinho a cada 3,5 s (Figma: "Paywall / Benefícios"). */
const PASSA_A_CADA_MS = 3500;
/** Proporção natural dos mockups de celular (`Paywall-Janela` / `Paywall-Sons`: 1462×2998). */
const PROPORCAO_CELULAR = 1462 / 2998;

export function TelaPrimeiraClasse({ onFechar }: { onFechar?: () => void } = {}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduzir = useReducedMotion();
  const larguraOferta = Math.min(width, 440) - 2 * screenGutter;

  const [plano, setPlano] = useState<Plano>('anual');
  const [slideAtual, setSlideAtual] = useState(0);
  const [avisoLegal, setAvisoLegal] = useState<'restaurar' | 'documentos' | null>(null);
  const trocarClasse = useTrocarClasseDeTeste();

  // Posição contínua do carrossel na UI thread: dirige os pontos do topo e o crossfade dos slides.
  const scrollX = useSharedValue(0);
  const progressoCarrossel = useDerivedValue(() => (width > 0 ? scrollX.value / width : 0));

  // Transição sutil (150 ms ease-out) no texto de condições quando o plano muda (sem animar na abertura).
  const trocaCondicoes = useSharedValue(1);
  const primeiraMontagem = useRef(true);
  useEffect(() => {
    if (primeiraMontagem.current) {
      primeiraMontagem.current = false;
      return;
    }
    trocaCondicoes.set(0);
    trocaCondicoes.set(withTiming(1, { duration: motion.duration.short3, easing: motion.easing.easeOut, reduceMotion: ReduceMotion.System }));
  }, [plano, trocaCondicoes]);

  const estiloCondicoes = useAnimatedStyle(() => ({
    opacity: trocaCondicoes.value,
    transform: [{ translateY: reduzir ? 0 : interpolate(trocaCondicoes.value, [0, 1], [4, 0], Extrapolation.CLAMP) }],
  }));

  const preco = emReais(PRECO_CENTAVOS[plano]);
  const dias = DIAS_GRATIS[plano];
  const cta =
    plano === 'anual' ? t('primeiraClasse.ctaAnual', { dias }) : plano === 'mensal' ? t('primeiraClasse.ctaMensal', { preco }) : t('primeiraClasse.ctaVitalicio', { preco });
  const condicoes =
    plano === 'anual'
      ? t('primeiraClasse.condicoesAnual', { dias, preco, aviso: AVISO_ANTES_DA_COBRANCA_DIAS })
      : plano === 'mensal'
        ? t('primeiraClasse.condicoesMensal', { preco })
        : t('primeiraClasse.condicoesVitalicio', { preco });

  const fechar = onFechar ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  const assinar = () => {
    if (!mostrarFerramentasDev) return;
    trocarClasse('primeira');
    fechar();
  };

  return (
    <View style={[styles.tela, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, space[12]) }]}>
      <View style={styles.carrosselBloco}>
        <Carrossel largura={width} atual={slideAtual} onMudar={setSlideAtual} scrollX={scrollX} />
      </View>

      <View pointerEvents="none" style={[styles.indicadorTopo, { top: insets.top + space[12] + 15 }]}>
        <IndicadorDePaginas total={BENEFICIOS.length} atual={slideAtual} progresso={progressoCarrossel} />
      </View>

      <IconButton
        icon="fechar"
        accessibilityLabel={t('primeiraClasse.fechar')}
        onPress={fechar}
        style={[styles.fecharFlutuante, { top: insets.top + space[12], right: screenGutter }]}
      />

      <View style={[styles.oferta, { width: larguraOferta }]}>
        <View style={styles.planos} accessibilityRole="radiogroup" accessibilityLabel={t('primeiraClasse.planos')}>
          {PLANOS.map((p) => {
            const nome = t(NOME_DO_PLANO[p]);
            const precoDoPlano = emReais(PRECO_CENTAVOS[p]);
            const periodo = t(PERIODO_DO_PLANO[p]);
            return (
              <PaywallPlano
                key={p}
                nome={nome}
                preco={precoDoPlano}
                periodo={periodo}
                selecionado={plano === p}
                etiqueta={p === 'anual' && economiaDoAnual() > 0 ? t('primeiraClasse.economize', { pct: economiaDoAnual() }) : undefined}
                accessibilityLabel={t('primeiraClasse.planoAcessivel', { nome, preco: precoDoPlano, periodo })}
                onPress={() => setPlano(p)}
              />
            );
          })}
        </View>

        <Button label={cta} icon={null} animateLabel onPress={assinar} disabled={!mostrarFerramentasDev} />

        {!mostrarFerramentasDev ? (
          <Text variant="Caption/Regular 12" tone="tertiary" style={styles.centro}>
            {t('primeiraClasse.emBreve')}
          </Text>
        ) : (
          <Animated.View style={estiloCondicoes}>
            <Text variant="Caption/Regular 12" tone="tertiary" style={styles.centro}>
              {condicoes}
            </Text>
          </Animated.View>
        )}

        <View style={styles.linksLegais}>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setAvisoLegal('restaurar')} style={({ pressed }) => [styles.linkLegal, pressed && styles.linkPressed]}>
            <Text variant="Caption/Regular 12" tone="muted" style={styles.textoLegal}>
              {t('primeiraClasse.restaurar')}
            </Text>
          </Pressable>

          <View style={styles.linksDireita}>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setAvisoLegal('documentos')} style={({ pressed }) => [styles.linkLegal, pressed && styles.linkPressed]}>
              <Text variant="Caption/Regular 12" tone="muted" style={styles.textoLegal}>
                {t('primeiraClasse.termos')}
              </Text>
            </Pressable>
            <View style={styles.separadorLegal} />
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setAvisoLegal('documentos')} style={({ pressed }) => [styles.linkLegal, pressed && styles.linkPressed]}>
              <Text variant="Caption/Regular 12" tone="muted" style={styles.textoLegal}>
                {t('primeiraClasse.privacidade')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      <BottomSheet
        visible={avisoLegal !== null}
        onClose={() => setAvisoLegal(null)}
        title={avisoLegal === 'restaurar' ? t('primeiraClasse.restaurarEmBreveTitulo') : t('sobre.documentosEmBreveTitulo')}
        subtitle={avisoLegal === 'restaurar' ? t('primeiraClasse.restaurarEmBreveTexto') : t('sobre.documentosEmBreveTexto')}
        footer={<Button size="medium" icon={null} label={t('sobre.entendi')} onPress={() => setAvisoLegal(null)} />}
      />
    </View>
  );
}

const NOME_DO_PLANO: Record<Plano, ChaveDeTexto> = { anual: 'primeiraClasse.anual', mensal: 'primeiraClasse.mensal', vitalicio: 'primeiraClasse.vitalicio' };
const PERIODO_DO_PLANO: Record<Plano, ChaveDeTexto> = {
  anual: 'primeiraClasse.porAno',
  mensal: 'primeiraClasse.porMes',
  vitalicio: 'primeiraClasse.pagamentoUnico',
};

function Carrossel({
  largura,
  atual,
  onMudar,
  scrollX,
}: {
  largura: number;
  atual: number;
  onMudar: (indice: number) => void;
  scrollX: SharedValue<number>;
}) {
  const reduzir = useReducedMotion();
  const lista = useRef<FlatList<Beneficio>>(null);
  const [arrastando, setArrastando] = useState(false);

  const aoRolar = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.set(e.contentOffset.x);
    },
  });

  // Passa sozinho a cada 3,5 s e pausa só enquanto o usuário arrasta; retoma ao soltar.
  useEffect(() => {
    if (reduzir || arrastando || BENEFICIOS.length <= 1 || largura <= 0) return;
    const id = setTimeout(() => {
      const proximo = (atual + 1) % BENEFICIOS.length;
      lista.current?.scrollToOffset({ offset: proximo * largura, animated: true });
      onMudar(proximo);
    }, PASSA_A_CADA_MS);
    return () => clearTimeout(id);
  }, [atual, arrastando, largura, onMudar, reduzir]);

  return (
    <Animated.FlatList
      ref={lista}
      data={BENEFICIOS}
      keyExtractor={(b) => b.id}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={aoRolar}
      style={{ width: largura, flexGrow: 1 }}
      contentContainerStyle={styles.conteudoCarrossel}
      getItemLayout={(_, i) => ({ length: largura, offset: largura * i, index: i })}
      onScrollBeginDrag={() => setArrastando(true)}
      onScrollEndDrag={() => setArrastando(false)}
      onMomentumScrollEnd={(e) => {
        setArrastando(false);
        const indice = Math.max(0, Math.min(BENEFICIOS.length - 1, Math.round(e.nativeEvent.contentOffset.x / largura)));
        onMudar(indice);
      }}
      renderItem={({ item, index }) => (
        <SlideBeneficio
          beneficio={item}
          indice={index}
          largura={largura}
          scrollX={scrollX}
          reduzir={reduzir}
        />
      )}
    />
  );
}

function SlideBeneficio({
  beneficio,
  indice,
  largura,
  scrollX,
  reduzir,
}: {
  beneficio: Beneficio;
  indice: number;
  largura: number;
  scrollX: SharedValue<number>;
  reduzir: boolean;
}) {
  const estiloIlustracao = useAnimatedStyle(() => {
    if (reduzir || largura <= 0) return { transform: [{ scale: 1 }] };
    const entrada = [(indice - 1) * largura, indice * largura, (indice + 1) * largura];
    const escala = interpolate(scrollX.value, entrada, [0.96, 1, 0.96], Extrapolation.CLAMP);
    return { transform: [{ scale: escala }] };
  });

  const estiloTexto = useAnimatedStyle(() => {
    if (largura <= 0) return { opacity: 1 };
    const entrada = [(indice - 1) * largura, indice * largura, (indice + 1) * largura];
    const opacidade = interpolate(scrollX.value, entrada, [0.35, 1, 0.35], Extrapolation.CLAMP);
    return { opacity: opacidade };
  });

  return (
    <View style={[styles.slide, { width: largura }]}>
      <Animated.View style={[styles.arte, estiloIlustracao]}>
        <Ilustracao beneficio={beneficio} largura={largura} />
      </Animated.View>
      <Animated.View style={[styles.blocoTexto, estiloTexto]}>
        <Plus />
        <View style={styles.textos}>
          <Text variant="Heading/Sheet 22" style={styles.centro} accessibilityRole="header">
            {t(beneficio.titulo)}
          </Text>
          <Text variant="Body/Small 13" tone="tertiary" style={[styles.centro, styles.subtitulo]}>
            {t(beneficio.texto)}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

function Ilustracao({ beneficio, largura }: { beneficio: Beneficio; largura: number }) {
  const larguraCelular = Math.round(Math.min(256, largura * 0.62));
  const alturaCelular = Math.round(larguraCelular / PROPORCAO_CELULAR);
  const arteIntegral = beneficio.modo === 'integral';

  return (
    <View style={styles.ilustracao} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {beneficio.modo === 'celular-topo' ? (
        <Image
          source={beneficio.imagem}
          style={[styles.celular, { width: larguraCelular, height: alturaCelular, top: '2.5%' }]}
          resizeMode="contain"
        />
      ) : null}

      {beneficio.modo === 'celular-baixo' ? (
        <Image
          source={beneficio.imagem}
          style={[styles.celular, { width: larguraCelular, height: alturaCelular, top: '-27%' }]}
          resizeMode="contain"
        />
      ) : null}

      {beneficio.modo === 'colecao' ? (
        <View style={styles.colecaoWrap}>
          <Image source={beneficio.imagem} style={styles.contidaImg} resizeMode="contain" />
        </View>
      ) : null}

      {beneficio.modo === 'contida' ? (
        <View style={styles.contidaWrap}>
          <Image source={beneficio.imagem} style={styles.contidaImg} resizeMode="contain" />
        </View>
      ) : null}

      {arteIntegral ? (
        <View style={styles.integralWrap}>
          <Image
            source={beneficio.imagem}
            style={[styles.contidaImg, { transform: [{ scale: beneficio.escalaImagem ?? 1 }] }]}
            resizeMode="contain"
          />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.bordasDaArte]} />
        </View>
      ) : null}

      {!arteIntegral && <View pointerEvents="none" style={styles.degrade} />}
    </View>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: color.bg.app,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fecharFlutuante: {
    position: 'absolute',
    zIndex: 10,
  },
  indicadorTopo: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  carrosselBloco: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    marginBottom: space[8],
  },
  conteudoCarrossel: {
    height: '100%',
  },
  slide: {
    alignItems: 'center',
  },
  arte: {
    flex: 1,
    width: '100%',
  },
  ilustracao: {
    width: '100%',
    height: '100%',
    backgroundColor: color.bg.app,
    overflow: 'hidden',
    alignItems: 'center',
  },
  celular: {
    position: 'absolute',
  },
  colecaoWrap: {
    flex: 1,
    width: '100%',
    paddingHorizontal: space[12],
    paddingTop: space[12],
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  contidaWrap: {
    flex: 1,
    width: '100%',
    paddingHorizontal: screenGutter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  integralWrap: {
    flex: 1,
    alignSelf: 'stretch',
    marginHorizontal: space[12],
    marginTop: space[32] + space[2],
    marginBottom: space[20],
    overflow: 'hidden',
  },
  bordasDaArte: {
    backgroundImage: `linear-gradient(180deg, ${color.bg.app}, transparent 5%, transparent 95%, ${color.bg.app})`,
  },
  contidaImg: {
    width: '100%',
    height: '100%',
  },
  degrade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundImage: `linear-gradient(180deg, transparent 58%, ${color.bg.app} 95%)`,
  },
  blocoTexto: {
    marginTop: -space[20],
    alignItems: 'center',
    gap: space[12],
    paddingHorizontal: space[24],
  },
  textos: {
    alignItems: 'center',
    gap: space[6],
  },
  subtitulo: {
    fontSize: 14,
    lineHeight: 20,
  },
  oferta: {
    gap: space[14],
    paddingTop: space[8],
  },
  planos: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space[12],
    paddingTop: space[12],
  },
  centro: {
    textAlign: 'center',
  },
  linksLegais: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space[2],
  },
  linksDireita: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[16],
  },
  linkLegal: {
    minHeight: 28,
    justifyContent: 'center',
  },
  textoLegal: {
    fontSize: 10,
    lineHeight: 14,
  },
  linkPressed: {
    opacity: 0.7,
  },
  separadorLegal: {
    width: 1,
    height: 14,
    backgroundColor: color.border.subtle,
  },
});
