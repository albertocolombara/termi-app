/**
 * Globo de rotas (Início e Estatísticas · Figma v3). Diferente do globo do voo: é um globo pontilhado,
 * leve, com as rotas que o usuário já voou destacadas em amarelo.
 *
 * - Gira devagar sozinho quando ninguém mexe (para com "reduzir movimento").
 * - Arrastar gira; pinça aproxima para explorar os aeroportos.
 * - Tocar numa rota mostra um bloco compacto do voo (Figma "Globo/Detalhes da rota") e gira o globo
 *   até ela; tocar fora ou no × fecha.
 * - As rotas ficam paradas (sem cometa nem pulso no destino: Alberto, build-46).
 * - Vinheta nas bordas, na cor do fundo, para o globo com zoom não aparecer "cortado" em cima e embaixo.
 *
 * A Terra é desenhada num shader (pontos de terra por uma máscara 1024 × 512) e os arcos numa Picture
 * refeita a cada quadro na thread de interface. Fora de foco (`ativo` falso) o quadro para.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Canvas, Fill, ImageShader, LinearGradient, Picture, Rect, Shader, Skia, createPicture, useImage, vec } from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { color, radius, space, Text } from '@/ds';
import { motion } from '@/ds/motion';
import { codigoAeroporto, dataRelativa, type RotaVoada } from '@/domain/historico/historico';
import { t } from '@/i18n';

import { arcoNaTela, centroDaRota, escondido, maisPerto, projetar, rotaNoToque, vetor, zoomParaRota, type Vec3 } from './geometria';
import { CORES_GLOBO_DE_ROTAS, MASCARA, RAIO_RELATIVO_GLOBO_DE_ROTAS, SKSL_GLOBO_DE_ROTAS } from './shader';

const efeito = Skia.RuntimeEffect.Make(SKSL_GLOBO_DE_ROTAS)!;
const RAD = Math.PI / 180;

/** Inclinação padrão: um pouco de cima, para mostrar mais do hemisfério norte, onde há mais terra. */
const TILT_PADRAO = 20 * RAD;
const TILT_MAX = 70 * RAD;
const ZOOM_ESTATISTICAS = 1.8;
const ZOOM_INICIO = 24;
/** Faixas de latitude da grade de pontos. */
const LINHAS = 230;
/** Giro automático (rad/s) e espera depois do último toque. */
const GIRO = 0.06;
const ESPERA_MS = 2500;
/** Rotas desenhadas (as mais recentes). */
const MAX_ROTAS = 80;
/** Vinheta discreta só nas bordas extremas (para o zoom), sem escurecer o globo em 1×. */
const VINHETA_V = 0.06;
const VINHETA_H = 0.04;
/** Um toque logo depois de soltar um arrasto (ou com o globo ainda girando pela inércia) não seleciona rota. */
const PAUSA_APOS_ARRASTO_MS = 250;
const GIRO_QUE_IGNORA_TOQUE = 0.4;
const ALCANCE_DO_TOQUE = 22;
const LARGURA_DO_BLOCO = 184;

type RotaNoGlobo = { a: Vec3; b: Vec3; origem: string; destino: string };

export type GloboDeRotasProps = {
  rotas: RotaVoada[];
  telaInicial?: boolean;
  largura: number;
  altura: number;
  /** Instante para as datas do bloco ("hoje", "ontem"). */
  agora: number;
  /** Fora de foco (outra tela por cima, app em segundo plano) o globo para de desenhar. */
  ativo?: boolean;
  /** Dentro de uma tela que rola (estatísticas): arrastar só gira na horizontal. */
  dentroDeRolagem?: boolean;
  /** Mensagem exibida antes do primeiro pouso. */
  dica?: { titulo: string; texto: string } | null;
};

export function GloboDeRotas({ rotas, telaInicial = false, largura, altura, agora, ativo = true, dentroDeRolagem = false, dica }: GloboDeRotasProps) {
  const mascara = useImage(require('../../assets/globo/terra-mascara.png'));
  const reduzir = useReducedMotion();
  const [aeroportoAtivo, setAeroportoAtivo] = useState<string | null>(null);
  const visiveis = useMemo(() => aeroportoAtivo
    ? rotas.filter(rota => codigoAeroporto(rota.destino) === aeroportoAtivo)
    : telaInicial ? [] : rotas.slice(0, MAX_ROTAS), [rotas, aeroportoAtivo, telaInicial]);
  const ultimoDestino = rotas[0]?.destino;
  const ultimoCodigo = ultimoDestino && codigoAeroporto(ultimoDestino);
  const cidadeAtiva = visiveis[0]?.destino.cidade?.trim();
  const pousos = visiveis.reduce((total, rota) => total + rota.voos, 0);
  const aeroportos = useMemo(() => {
    const pontos = new Map<string, Vec3>();
    if (telaInicial) {
      for (const rota of aeroportoAtivo ? visiveis : rotas) {
        for (const aeroporto of aeroportoAtivo ? [rota.origem, rota.destino] : [rota.destino]) {
          const chave = codigoAeroporto(aeroporto);
          if (!pontos.has(chave)) pontos.set(chave, vetor(aeroporto.lat, aeroporto.lon));
        }
      }
    }
    return Array.from(pontos, ([chave, posicao]) => ({ chave, posicao }));
  }, [rotas, visiveis, aeroportoAtivo, telaInicial]);
  const geometria = useMemo<RotaNoGlobo[]>(
    () =>
      visiveis.map((r) => ({
        origem: codigoAeroporto(r.origem),
        destino: codigoAeroporto(r.destino),
        a: vetor(r.origem.lat, r.origem.lon),
        b: vetor(r.destino.lat, r.destino.lon),
      })),
    [visiveis],
  );
  const rotasSV = useSharedValue<RotaNoGlobo[]>(geometria);
  useEffect(() => {
    rotasSV.set(geometria);
  }, [geometria, rotasSV]);

  // Começa olhando a rota mais recente; sem rotas, Europa, África e o Atlântico (como no Figma).
  const inicio = useMemo(() => {
    if (telaInicial && ultimoDestino) return { yaw: ultimoDestino.lon * RAD, tilt: ultimoDestino.lat * RAD };
    if (!geometria.length) return { yaw: -12 * RAD, tilt: TILT_PADRAO };
    const c = centroDaRota(geometria[0].a, geometria[0].b);
    return { yaw: c.yaw - 0.35, tilt: TILT_PADRAO };
  }, [geometria, telaInicial, ultimoDestino]);

  const yaw = useSharedValue(inicio.yaw);
  const tilt = useSharedValue(inicio.tilt);
  const zoom = useSharedValue(1);
  const vy = useSharedValue(0);
  const vt = useSharedValue(0);
  const arrastando = useSharedValue(false);
  const ajustandoZoom = useSharedValue(false);
  const ultimoToque = useSharedValue(0);
  const fimDoArrasto = useSharedValue(0);
  const cameraAnterior = useSharedValue<{ yaw: number; tilt: number; zoom: number } | null>(null);
  const selecionada = useSharedValue(-1);
  const [indiceSelecionado, setIndiceSelecionado] = useState(-1);
  const [montado, setMontado] = useState(false);
  const alturaDoBloco = useSharedValue(77);

  const cx = largura / 2;
  const cy = altura / 2;
  const raioBase = Math.min(largura, altura) * RAIO_RELATIVO_GLOBO_DE_ROTAS;

  function restaurarCamera() {
    'worklet';
    const anterior = cameraAnterior.get();
    if (!anterior) return;
    cameraAnterior.set(null);
    vy.set(0);
    vt.set(0);
    const cfg = { duration: motion.duration.long2, easing: motion.easing.emphasizedDecelerate, reduceMotion: ReduceMotion.System };
    yaw.set(withTiming(maisPerto(yaw.get(), anterior.yaw), cfg));
    tilt.set(withTiming(anterior.tilt, cfg));
    zoom.set(withTiming(anterior.zoom, cfg));
  }

  // Uma rota nova (ex.: volta do pouso) zera a seleção.
  useEffect(() => {
    cameraAnterior.set(null);
    selecionada.set(-1);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIndiceSelecionado(-1);
  }, [geometria, selecionada, cameraAnterior]);

  const quadro = useFrameCallback((info) => {
    'worklet';
    const dt = Math.min(0.05, (info.timeSincePreviousFrame ?? 16) / 1000);
    if (arrastando.get() || ajustandoZoom.get()) return;
    const v1 = vy.get();
    const v2 = vt.get();
    if (Math.abs(v1) > 1e-4 || Math.abs(v2) > 1e-4) {
      yaw.set(yaw.get() + v1 * dt);
      tilt.set(Math.max(-TILT_MAX, Math.min(TILT_MAX, tilt.get() + v2 * dt)));
      vy.set(v1 * Math.pow(0.05, dt));
      vt.set(v2 * Math.pow(0.05, dt));
    }
    if (selecionada.get() >= 0 || aeroportoAtivo || reduzir) return;
    if (Date.now() - ultimoToque.get() > ESPERA_MS) {
      if (telaInicial && zoom.get() > 1) {
        const excesso = (zoom.get() - 1) * Math.exp(-4 * dt);
        zoom.set(excesso < 0.002 ? 1 : 1 + excesso);
      }
      yaw.set(yaw.get() - GIRO * dt);
      tilt.set(tilt.get() + (TILT_PADRAO - tilt.get()) * Math.min(1, dt * 0.4));
    }
  }, false);
  useEffect(() => {
    quadro.setActive(ativo);
  }, [ativo, quadro]);

  // Garante o primeiro desenho no Skia Android dentro de ScrollView (ex.: TelaEstatisticas):
  // quando a textura e o layout ficam prontos após a transição de tela, força um repaint imediato.
  useEffect(() => {
    if (!mascara || !montado || largura <= 0 || altura <= 0) return;
    const id = requestAnimationFrame(() => {
      yaw.set(yaw.get() + 1e-5);
      quadro.setActive(false);
      quadro.setActive(ativo);
    });
    return () => cancelAnimationFrame(id);
  }, [mascara, montado, largura, altura, ativo, yaw, quadro]);

  // ── Gestos ──
  const zoomMaximo = telaInicial ? ZOOM_INICIO : ZOOM_ESTATISTICAS;
  const zoomInicial = useSharedValue(1);
  const pinca = usePinchGesture({
    onBegin: () => {
      'worklet';
      zoomInicial.set(zoom.get());
    },
    onActivate: () => {
      'worklet';
      ajustandoZoom.set(true);
    },
    onDeactivate: () => {
      'worklet';
      ajustandoZoom.set(false);
      ultimoToque.set(Date.now());
    },
    onUpdate: (e) => {
      'worklet';
      zoom.set(Math.max(1, Math.min(zoomMaximo, zoomInicial.get() * e.scale)));
      ultimoToque.set(Date.now());
    },
  });
  const arrasto = usePanGesture({
    maxPointers: 1,
    // Dentro de uma tela que rola, só ativa com movimento horizontal (o vertical fica para a rolagem).
    // Sem spread aqui: o plugin do Worklets não aceita `...` na configuração dos gestos (build de 24/11).
    activeOffsetX: dentroDeRolagem ? [-8, 8] : undefined,
    failOffsetY: dentroDeRolagem ? [-12, 12] : undefined,
    onActivate: () => {
      'worklet';
      arrastando.set(true);
      vy.set(0);
      vt.set(0);
    },
    onUpdate: (e) => {
      'worklet';
      const r = raioBase * zoom.get();
      yaw.set(yaw.get() - e.changeX / r);
      if (!dentroDeRolagem) tilt.set(Math.max(-TILT_MAX, Math.min(TILT_MAX, tilt.get() + e.changeY / r)));
      ultimoToque.set(Date.now());
    },
    onDeactivate: (e) => {
      'worklet';
      const r = raioBase * zoom.get();
      vy.set(-e.velocityX / r);
      vt.set(dentroDeRolagem ? 0 : e.velocityY / r);
      arrastando.set(false);
      fimDoArrasto.set(Date.now());
      ultimoToque.set(Date.now());
    },
  });
  // Toque curto e quase parado: passar o dedo sobre uma linha enquanto gira não abre a rota.
  const toque = useTapGesture({
    maxDistance: 8,
    maxDuration: 300,
    onActivate: (e) => {
      'worklet';
      const agoraMs = Date.now();
      ultimoToque.set(agoraMs);
      if (arrastando.get() || agoraMs - fimDoArrasto.get() < PAUSA_APOS_ARRASTO_MS) return;
      // Globo ainda girando pela inércia: o toque só segura o giro.
      if (Math.abs(vy.get()) > GIRO_QUE_IGNORA_TOQUE || Math.abs(vt.get()) > GIRO_QUE_IGNORA_TOQUE) {
        vy.set(0);
        vt.set(0);
        return;
      }
      const r = raioBase * zoom.get();
      if (telaInicial) {
        let maisProximo: string | null = null;
        let distanciaMinima = 11;
        for (const aeroporto of aeroportos) {
          if (aeroportoAtivo && aeroporto.chave !== aeroportoAtivo) continue;
          const p = projetar(aeroporto.posicao, 1, yaw.get(), tilt.get(), cx, cy, r);
          if (p.z <= 0) continue;
          const distancia = Math.hypot(e.x - p.x, e.y - p.y);
          if (distancia < distanciaMinima) {
            distanciaMinima = distancia;
            maisProximo = aeroporto.chave;
          }
        }
        if (maisProximo !== null) {
          restaurarCamera();
          selecionada.set(-1);
          scheduleOnRN(setIndiceSelecionado, -1);
          scheduleOnRN(setAeroportoAtivo, maisProximo === aeroportoAtivo ? null : maisProximo);
          vy.set(0);
          vt.set(0);
          return;
        }
      }
      const i = rotaNoToque(e.x, e.y, rotasSV.get(), yaw.get(), tilt.get(), cx, cy, r, aeroportoAtivo ? 10 : ALCANCE_DO_TOQUE);
      selecionada.set(i);
      scheduleOnRN(setIndiceSelecionado, i);
      if (i < 0) {
        restaurarCamera();
        if (aeroportoAtivo) scheduleOnRN(setAeroportoAtivo, null);
        return;
      }
      vy.set(0);
      vt.set(0);
      const rota = rotasSV.get()[i];
      const c = centroDaRota(rota.a, rota.b);
      const cfg = { duration: motion.duration.long2, easing: motion.easing.emphasizedDecelerate, reduceMotion: ReduceMotion.System };
      const destinoYaw = telaInicial ? c.yaw : c.yaw + 0.25;
      const destinoTilt = telaInicial ? c.tilt : Math.max(-TILT_MAX, Math.min(TILT_MAX, c.tilt));
      if (telaInicial) {
        if (!cameraAnterior.get()) cameraAnterior.set({ yaw: yaw.get(), tilt: tilt.get(), zoom: zoom.get() });
        const escala = zoomParaRota(rota.a, rota.b, destinoYaw, destinoTilt, raioBase, largura, altura, zoom.get());
        zoom.set(withTiming(escala, cfg));
      }
      yaw.set(withTiming(maisPerto(yaw.get(), destinoYaw), cfg));
      tilt.set(withTiming(destinoTilt, cfg));
    },
  });
  const gestos = useSimultaneousGestures(pinca, arrasto, toque);

  // ── Terra (shader): oceanos transparentes, sem halo e continentes mais nítidos ──
  const uniforms = useDerivedValue(() => {
    const escala = zoom.get();
    const restante = Math.max(0, (ZOOM_ESTATISTICAS - escala) / (ZOOM_ESTATISTICAS - 1));
    // Reduz o contraste logo no início da pinça e preserva a silhueta no zoom máximo.
    const opacidadeTerra = telaInicial ? 0.2 + 0.8 * restante * restante : 1;
    const [r, g, b] = CORES_GLOBO_DE_ROTAS.corTerra;
    return {
      centro: [cx, cy],
      raio: raioBase * escala,
      yaw: yaw.get(),
      tilt: tilt.get(),
      linhas: LINHAS,
      ...CORES_GLOBO_DE_ROTAS,
      corTerra: [r, g, b, opacidadeTerra],
    };
  });

  // ── Rotas (Picture refeita a cada quadro) ──
  const arcos = useDerivedValue(() => {
    const r = raioBase * zoom.get();
    const y = yaw.get();
    const tl = tilt.get();
    const lista = rotasSV.get();
    const sel = selecionada.get();
    return createPicture((canvas) => {
      const linha = Skia.Paint();
      linha.setAntiAlias(true);
      linha.setStyle(1);
      linha.setStrokeCap(1);
      linha.setColor(Skia.Color(color.accent.default));
      const ponto = Skia.Paint();
      ponto.setAntiAlias(true);
      ponto.setColor(Skia.Color(color.accent.default));
      const atenuar = sel >= 0 ? 0.35 : 1;

      for (let i = 0; i < lista.length; i++) {
        const pts = arcoNaTela(lista[i].a, lista[i].b, y, tl, cx, cy, r);
        // Só o que está na frente: o globo é opaco, o lado de trás não aparece (Alberto, build-47).
        const frente = Skia.PathBuilder.Make();
        for (let k = 0; k < pts.length - 1; k++) {
          if (escondido(pts[k]) || escondido(pts[k + 1])) continue;
          frente.moveTo(pts[k].x, pts[k].y);
          frente.lineTo(pts[k + 1].x, pts[k + 1].y);
        }
        const destaque = i === (telaInicial && sel < 0 ? 0 : sel);
        linha.setStrokeWidth(destaque ? 2 : 1.1);
        linha.setAlphaf(destaque ? 1 : 0.4 * atenuar);
        canvas.drawPath(frente.detach(), linha);

        if (telaInicial) continue;
        // Pontas: origem pequena, destino com anel.
        const ini = pts[0];
        const fim = pts[pts.length - 1];
        if (ini.z > 0) {
          ponto.setAlphaf(destaque ? 1 : 0.7 * atenuar);
          canvas.drawCircle(ini.x, ini.y, destaque ? 2.6 : 1.8, ponto);
        }
        if (fim.z > 0) {
          ponto.setAlphaf(destaque ? 1 : 0.9 * atenuar);
          canvas.drawCircle(fim.x, fim.y, destaque ? 3.2 : 2.2, ponto);
          linha.setStrokeWidth(1.2);
          linha.setAlphaf(destaque ? 0.9 : 0.3 * atenuar);
          canvas.drawCircle(fim.x, fim.y, destaque ? 6 : 4.5, linha);
        }
      }
      const ativa = lista[sel < 0 ? 0 : sel];
      for (const aeroporto of aeroportos) {
        const p = projetar(aeroporto.posicao, 1, y, tl, cx, cy, r);
        if (p.z <= 0) continue;
        const destino = aeroporto.chave === (aeroportoAtivo ?? ultimoCodigo);
        const destaque = destino || aeroporto.chave === ativa?.origem;
        ponto.setAlphaf(destaque ? 1 : 0.7 * atenuar);
        canvas.drawCircle(p.x, p.y, destaque ? 3 : 1.8, ponto);
        if (destino) {
          linha.setStrokeWidth(1.2);
          linha.setAlphaf(0.9);
          canvas.drawCircle(p.x, p.y, 6, linha);
        }
      }
    });
  });

  // ── Bloco da rota selecionada: acompanha o destino na tela ──
  const estiloDoBloco = useAnimatedStyle(() => {
    const i = selecionada.get();
    const lista = rotasSV.get();
    if (i < 0 || i >= lista.length) return { opacity: 0, transform: [{ translateX: -9999 }] };
    const p = projetar(lista[i].b, 1, yaw.get(), tilt.get(), cx, cy, raioBase * zoom.get());
    if (p.z < 0) return { opacity: 0, transform: [{ translateX: -9999 }] };
    const aDireita = p.x < largura * 0.55;
    const x = aDireita ? p.x + 12 : p.x - 12 - LARGURA_DO_BLOCO;
    const yTopo = Math.max(4, Math.min(altura - alturaDoBloco.get() - 4, p.y - 33));
    return { opacity: 1, transform: [{ translateX: Math.max(4, Math.min(largura - LARGURA_DO_BLOCO - 4, x)) }, { translateY: yTopo }] };
  });
  const setaEsquerda = useAnimatedStyle(() => {
    const i = selecionada.get();
    const lista = rotasSV.get();
    if (i < 0 || i >= lista.length) return { opacity: 0 };
    const p = projetar(lista[i].b, 1, yaw.get(), tilt.get(), cx, cy, raioBase * zoom.get());
    return { opacity: p.x < largura * 0.55 ? 1 : 0 };
  });
  const setaDireita = useAnimatedStyle(() => {
    const i = selecionada.get();
    const lista = rotasSV.get();
    if (i < 0 || i >= lista.length) return { opacity: 0 };
    const p = projetar(lista[i].b, 1, yaw.get(), tilt.get(), cx, cy, raioBase * zoom.get());
    return { opacity: p.x < largura * 0.55 ? 0 : 1 };
  });

  const fechar = () => {
    scheduleOnUI(restaurarCamera);
    selecionada.set(-1);
    setIndiceSelecionado(-1);
    ultimoToque.set(Date.now());
  };

  const rota = indiceSelecionado >= 0 ? visiveis[indiceSelecionado] : null;

  // Vinheta: do fundo da tela (opaco) ao fundo transparente. Mesma cor nas duas pontas para o
  // gradiente não escurecer no meio.
  const vinheta = useMemo(() => {
    const opaco = Skia.Color(color.bg.app);
    const transparente = Float32Array.from(opaco);
    transparente[3] = 0;
    return [opaco, transparente];
  }, []);
  const vv = altura * VINHETA_V;
  const vh = largura * VINHETA_H;

  return (
    <GestureDetector gesture={gestos}>
      <View style={{ width: largura, height: altura }} onLayout={() => !montado && setMontado(true)}>
        {/* Só o desenho é a "imagem" para o leitor de tela; o bloco da rota (com o ×) continua acessível. */}
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityRole="image"
          accessibilityLabel={telaInicial ? t('globoDeRotas.visaoPousos') : rotas.length === 1 ? t('globoDeRotas.acessivelUma') : t('globoDeRotas.acessivel', { n: rotas.length })}
        >
          {mascara && montado && largura > 0 && altura > 0 ? (
            <Canvas style={{ width: largura, height: altura }}>
              <Fill>
                <Shader source={efeito} uniforms={uniforms}>
                  <ImageShader image={mascara} tx="repeat" ty="clamp" fit="fill" rect={{ x: 0, y: 0, width: MASCARA.w, height: MASCARA.h }} />
                </Shader>
              </Fill>
              <Picture picture={arcos} />
              <Rect x={0} y={0} width={largura} height={vv}>
                <LinearGradient start={vec(0, 0)} end={vec(0, vv)} colors={vinheta} />
              </Rect>
              <Rect x={0} y={altura - vv} width={largura} height={vv}>
                <LinearGradient start={vec(0, altura)} end={vec(0, altura - vv)} colors={vinheta} />
              </Rect>
              <Rect x={0} y={0} width={vh} height={altura}>
                <LinearGradient start={vec(0, 0)} end={vec(vh, 0)} colors={vinheta} />
              </Rect>
              <Rect x={largura - vh} y={0} width={vh} height={altura}>
                <LinearGradient start={vec(largura, 0)} end={vec(largura - vh, 0)} colors={vinheta} />
              </Rect>
            </Canvas>
          ) : null}
        </View>

        {aeroportoAtivo && (
          <View pointerEvents="none" style={styles.indicadorAeroporto}>
            <Text variant="Caption/Regular 12" style={{ textAlign: 'center' }}>
              {aeroportoAtivo}
              {cidadeAtiva && <Text variant="Caption/Regular 12" tone="secondary">{' ' + cidadeAtiva}</Text>}
              {' · '}{t(pousos === 1 ? 'globoDeRotas.umPouso' : 'globoDeRotas.pousos', { n: pousos })}
            </Text>
          </View>
        )}

        {!rotas.length && dica ? (
          <View pointerEvents="none" style={[styles.bloco, styles.dica, { left: largura * 0.07, top: altura * 0.28 }]}>
            <Text variant="Label/Strong 14" style={{ paddingRight: space[24] }}>
              {dica.titulo}
            </Text>
            <Text variant="Caption/Regular 12" tone="secondary">
              {dica.texto}
            </Text>
            <View style={[styles.seta, styles.setaDireita, { top: 29 }]} />
          </View>
        ) : null}

        <Animated.View
          style={[styles.bloco, styles.blocoDaRota, estiloDoBloco]}
          pointerEvents={rota ? 'box-none' : 'none'}
          onLayout={(e) => alturaDoBloco.set(e.nativeEvent.layout.height)}
        >
          {rota ? (
            <>
              <View style={styles.linhaDaRota}>
                <Text variant="Label/Strong 14">{rota.ultimoVoo.origem.iata ?? rota.ultimoVoo.origem.icao ?? '—'}</Text>
                <Text variant="Body/Medium 14" tone="accent">
                  →
                </Text>
                <Text variant="Label/Strong 14">{rota.ultimoVoo.destino.iata ?? rota.ultimoVoo.destino.icao ?? '—'}</Text>
              </View>
              <Text variant="Caption/Regular 12" tone="secondary" numberOfLines={1}>
                {t('globoDeRotas.cidades', {
                  origem: rota.origem.cidade ?? rota.origem.nome ?? '—',
                  destino: rota.destino.cidade ?? rota.destino.nome ?? '—',
                })}
              </Text>
              <View style={styles.registro}>
                <View style={styles.etiqueta}>
                  <Text variant="Caption/Regular 12" tone="tertiary" style={styles.pequeno}>
                    {rota.ultimoVoo.callsign}
                  </Text>
                </View>
                <Text variant="Caption/Regular 12" tone="tertiary" style={styles.pequeno}>
                  {t('globoDeRotas.quando', { data: dataRelativa(rota.ultimoVoo.encerrouEm, agora), duracao: duracaoCurta(rota.ultimoVoo.minutosFoco) })}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={t('globoDeRotas.fechar')} hitSlop={10} onPress={fechar} style={styles.fechar}>
                <Text variant="Body/Large 16" style={{ fontSize: 18 }}>
                  ×
                </Text>
              </Pressable>
              <Animated.View style={[styles.seta, styles.setaEsquerda, setaEsquerda]} />
              <Animated.View style={[styles.seta, styles.setaDireita, setaDireita]} />
            </>
          ) : null}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/** "52 min", "1h 30" (depois de 60 min, em horas, como no painel). */
function duracaoCurta(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${String(m).padStart(2, '0')}` : `${h}h`;
}

const styles = StyleSheet.create({
  bloco: {
    position: 'absolute',
    width: LARGURA_DO_BLOCO,
    gap: space[4],
    paddingVertical: space[8],
    paddingHorizontal: space[10],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
    backgroundColor: color.globo.cartao,
    boxShadow: `0 8px 20px ${color.globo.sombraDoCartao}`,
  },
  indicadorAeroporto: { position: 'absolute', bottom: space[8], alignSelf: 'center', paddingHorizontal: space[10], paddingVertical: space[4], borderRadius: radius.lg, backgroundColor: color.globo.cartao },
  dica: {},
  blocoDaRota: { left: 0, top: 0 },
  linhaDaRota: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: space[24] },
  registro: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: space[2] },
  etiqueta: { paddingHorizontal: space[2], borderRadius: radius.xs, backgroundColor: color.bg.app },
  pequeno: { fontSize: 10.5, lineHeight: 14 },
  fechar: { position: 'absolute', top: 2, right: 2, width: 25, height: 25, alignItems: 'center', justifyContent: 'center' },
  // Seta do balão: quadrado girado com a borda só nos lados de fora.
  seta: {
    position: 'absolute',
    top: 33,
    width: 9,
    height: 9,
    backgroundColor: color.globo.cartao,
    borderColor: color.border.default,
    transform: [{ rotate: '45deg' }],
  },
  setaEsquerda: { left: -5, borderLeftWidth: 1, borderBottomWidth: 1 },
  setaDireita: { right: -5, borderRightWidth: 1, borderTopWidth: 1 },
});
