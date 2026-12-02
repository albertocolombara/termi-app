/** Comprovante do voo encerrado, nos estados E6 e E7 (UC-06 e UC-08). */
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mostrarFerramentasDev } from '@/config/env';
import { useCatalogo } from '@/data/colecao/catalogo';
import { useContagens } from '@/data/historico/useHistorico';
import { useResgatarMetaDiaria } from '@/data/meta/useMetaDiaria';
import { useSessaoEncerrada } from '@/data/sessoes/useSessaoEmAndamento';
import { souvenirDoPais } from '@/domain/colecao/catalogo';
import { ePrimeiroPouso, resumoDoDiario } from '@/domain/historico/historico';
import { chaveDoDia, recompensaDaMeta } from '@/domain/meta/metaDiaria';
import { useMetaDoDia } from '@/features/meta/useMetaDoDia';
import { subiuDeNivel } from '@/domain/status/niveis';
import { Button, Cauda, color, haptic, Icon, InfoBanner, LinhaTracejada, radius, screenGutter, space, Text } from '@/ds';
import { FolhaAlterarMeta } from '@/features/meta/FolhaAlterarMeta';
import { FolhaMetaDiaria } from '@/features/meta/FolhaMetaDiaria';
import { MetaDiariaBloco } from '@/features/meta/MetaDiariaBloco';
import { locale, t } from '@/i18n';
import { useClasse } from '@/services/compras';

import { Carimbo } from './Carimbo';
import { codigoDoLugar, duracao, nomeDoLugar } from './formato';
import { useNovoVoo } from './novoVoo';

const dataDoCarimbo = (ms: number) =>
  new Date(ms).toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '').replace(/ de /g, ' ').toUpperCase();

export function TelaPouso({ id, novoNivel, milhasDepois }: { id: string | undefined; novoNivel?: string; milhasDepois?: number }) {
  const insets = useSafeAreaInsets();
  const classeAtual = useClasse();
  const focada = useIsFocused();
  const q = useSessaoEncerrada(id);
  const s = q.data;
  const catalogo = useCatalogo();
  const contagens = useContagens();
  const { dia, voos, resgate, metaDoDia, minutosHoje, metaAlcancada, podeSalvar, salvarMeta } = useMetaDoDia();
  const [agora] = useState(() => Date.now());
  const resgatar = useResgatarMetaDiaria();
  const [folhaMetaAberta, setFolhaMetaAberta] = useState(false);
  const [definindoMeta, setDefinindoMeta] = useState(false);
  const [testandoPrimeiroPouso] = useState(
    () => mostrarFerramentasDev && useNovoVoo.getState().etapaDoTesteDeOnboarding === 'pouso',
  );
  const abriuAutoMeta = useRef(false);
  const abriuNovoNivel = useRef(false);
  const passouPeloNovoNivel = useRef(false);
  const vibrouPouso = useRef(false);

  const listaVoos = voos.data ?? [];
  const milhasTotais = resumoDoDiario(listaVoos).milhas + (contagens.data?.milhasBonus ?? 0);
  const jaResgatado = !!resgate.data;

  useEffect(() => {
    if (s?.resultado === 'pousou' && !vibrouPouso.current) {
      vibrouPouso.current = true;
      haptic.sucesso();
      if (testandoPrimeiroPouso) useNovoVoo.getState().setEtapaDoTesteDeOnboarding(null);
    }
  }, [s?.resultado, testandoPrimeiroPouso]);

  useEffect(() => {
    if (!abriuNovoNivel.current && s && novoNivel) {
      abriuNovoNivel.current = true;
      const timer = setTimeout(() => {
        router.push({
          pathname: '/novo-status',
          params: milhasDepois !== undefined ? { nivel: novoNivel, milhas: String(milhasDepois) } : { nivel: novoNivel },
        });
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [s, novoNivel, milhasDepois]);

  useEffect(() => {
    if (abriuNovoNivel.current && !focada) {
      passouPeloNovoNivel.current = true;
    }
  }, [focada]);

  useEffect(() => {
    const podeAbrirMeta = !novoNivel || passouPeloNovoNivel.current;
    if (!testandoPrimeiroPouso && !abriuAutoMeta.current && focada && podeAbrirMeta && s && voos.isSuccess && resgate.isSuccess && metaAlcancada && !jaResgatado) {
      abriuAutoMeta.current = true;
      setFolhaMetaAberta(true);
    }
  }, [s, novoNivel, focada, voos.isSuccess, resgate.isSuccess, metaAlcancada, jaResgatado, testandoPrimeiroPouso]);

  const handleResgatarMeta = () => {
    if (metaDoDia === null || !metaAlcancada || chaveDoDia(Date.now()) !== dia) return;
    const r = recompensaDaMeta(metaDoDia, classeAtual);
    const milhasAntes = milhasTotais;
    const milhasDepoisDoBonus = milhasAntes + r.milhas;
    resgatar.mutate(
      { dia, metaH: r.metaH, milhas: r.milhas, dolares: r.dolares, quando: Date.now() },
      {
        onSuccess: () => {
          const subiu = subiuDeNivel(milhasAntes, milhasDepoisDoBonus);
          if (subiu) {
            setTimeout(() => {
              router.push({ pathname: '/novo-status', params: { nivel: subiu.id, milhas: String(milhasDepoisDoBonus) } });
            }, 260);
          }
        },
        onSettled: () => setFolhaMetaAberta(false),
      },
    );
  };

  if (!s) {
    return (
      <View style={[styles.tela, { paddingTop: insets.top + space[24], gap: space[20] }]}>
        <InfoBanner message={q.isError ? t('pouso.erro') : id && q.isPending ? t('dial.procurando') : t('pouso.nenhuma')} />
        {q.isError ? <Button variant="secondary" label={t('pouso.tentarNovamente')} onPress={() => void q.refetch()} /> : null}
        <Button variant="link" size="medium" label={t('pouso.voltarAoInicio')} onPress={() => router.dismissTo('/')} style={{ alignSelf: 'flex-start' }} />
      </View>
    );
  }

  const pousou = s.resultado === 'pousou';
  const primeiroPouso = pousou && (testandoPrimeiroPouso || (voos.isSuccess && ePrimeiroPouso(listaVoos, s.id)));
  const convidarParaMeta = primeiroPouso && (testandoPrimeiroPouso || metaDoDia === null);
  const cidade = nomeDoLugar(s.voo.destino);
  const codigo = codigoDoLugar(s.voo.destino);
  const { motivo } = s;

  const feitas = motivo.tarefas.filter((x) => x.feita).length;
  const tudoFeito = pousou && motivo.tarefas.length > 0 && feitas === motivo.tarefas.length;
  const verNoDiario = () => router.push({ pathname: '/diario/[id]', params: { id: s.id } });
  const souvenir = pousou ? souvenirDoPais(catalogo, s.voo.destino.pais, agora) : null;
  const abrirLoja = () => souvenir && router.push({ pathname: '/loja/[pais]', params: { pais: souvenir.pais, sessao: s.id } });

  return (
    <View style={[styles.tela, { paddingTop: insets.top, paddingBottom: insets.bottom + space[16] }]}>
      <ScrollView style={styles.resumo} contentContainerStyle={styles.conteudo}>
        <View style={{ gap: space[8] }}>
          <View style={styles.cabecalhoLinha}>
            <Cauda pais={s.voo.companhiaPais} tamanho={20} />
            <View style={styles.callsignBadge}>
              <Text variant="Caption/Regular 12" tone="secondary" style={{ fontSize: 11 }}>
                {s.voo.callsign}
              </Text>
            </View>
            <Text variant="Caption/Regular 12" tone="tertiary" numberOfLines={1} style={{ flex: 1 }}>
              {`${nomeDoLugar(s.voo.origem)} → ${cidade}`}
            </Text>
          </View>
          <Text variant="Heading/Screen 32" style={{ fontSize: 32, lineHeight: 37, fontWeight: '500' }} accessibilityRole="header">
            {primeiroPouso ? t('onboardingV2.primeiroPouso') : pousou ? t('pouso.titulo', { cidade }) : t('pouso.tituloAntes')}
          </Text>
          <Text variant="Body/Medium 14" tone="tertiary">
            {t('pouso.resumoVoo', { tempo: duracao(s.minutosFoco), milhas: s.milhasVoadas.toLocaleString(locale()) })}
          </Text>
        </View>

        <View style={{ gap: space[12] }}>
          <View style={s.multiplicador === 2 && styles.cartaoPlus}>
            <View style={styles.cartaoPapel}>
              {pousou ? (
                <View style={styles.areaDoCarimbo} accessible accessibilityLabel={t('pouso.carimboAcessivel', { cidade, codigo, data: dataDoCarimbo(s.encerrouEm) })}>
                  <Carimbo cidade={cidade} codigo={codigo} data={dataDoCarimbo(s.encerrouEm)} />
                </View>
              ) : null}
              <View style={styles.legenda}>
                <Text variant="Body/Large Medium 16" tone="onPaper" style={styles.tituloPapel}>
                  {pousou ? t('pouso.carimboDe', { cidade }) : t('pouso.ganhos')}
                </Text>
                <Text variant="Caption/Regular 12" style={styles.textoPapel}>
                  {pousou ? t('pouso.adicionadoAoPassaporte') : t('pouso.proporcionais')}
                </Text>
              </View>
              <LinhaTracejada cor={color.cartao.tracejado} />
              <View style={styles.grade}>
                <Bloco valor={t('pouso.milhas', { milhas: s.milhasVoadas.toLocaleString(locale()) })} rotulo={t('pouso.milhasGanhas')} />
                <View style={styles.divisorVerticalPapel} />
                <Bloco valor={t('pouso.dolares', { dolares: s.dolares.toLocaleString(locale()) })} rotulo={t('pouso.paraSouvenirs')} />
              </View>
            </View>
            {s.multiplicador === 2 ? (
              <Text variant="Caption/Medium 12" style={styles.faixaPlus}>
                <Text variant="Caption/Strong 12" tone="accent">{pousou ? t('pouso.multiplicador', { n: s.multiplicador }) : t('pouso.plusBonus2x')}</Text>
                {' '}{t('pouso.bonusAplicado', { milhas: s.milhas.toLocaleString(locale()) })}
              </Text>
            ) : null}
          </View>
          {!pousou ? (
            <View style={styles.aviso}>
              <Icon name="info" size={16} color={color.text.muted} />
              <Text variant="Caption/Regular 12" tone="tertiary" style={{ flexShrink: 1 }}>
                {t('pouso.carimboELoja', { cidade })}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Linha silenciosa do diário abaixo do cartão (Figma 05 · Pouso · Clean) */}
        <Pressable accessibilityRole="button" onPress={verNoDiario} style={({ pressed }) => [styles.linhaDiario, pressed && { opacity: 0.75 }]}>
          <View style={[styles.checkCirculo, !tudoFeito && styles.checkNeutro]}>
            <Icon name={tudoFeito ? 'confirmacao' : 'logbook'} size={12} color={tudoFeito ? color.status.success : color.text.secondary} />
          </View>
          <View style={{ flex: 1, gap: space[2] }}>
            <Text variant="Label/Medium 14" numberOfLines={1}>
              {(pousou && motivo.foco) || t('pouso.vooSalvoNoDiario')}
            </Text>
            {pousou && motivo.tarefas.length > 0 ? (
              <Text variant="Caption/Regular 12" tone="tertiary">
                {t('pouso.tarefasFeitas', { feitas, total: motivo.tarefas.length })}
              </Text>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Text variant="Caption/Regular 12" tone="tertiary">{t('diario.rotuloCurto')}</Text>
            <Icon name="chevronRight" size={14} color={color.text.tertiary} />
          </View>
        </Pressable>

        {convidarParaMeta ? (
          <View style={{ gap: space[8] }}>
            <Text variant="Body/Small 13" tone="secondary">
              {minutosHoje > 0
                ? t('onboardingV2.metaComProgresso', { tempo: duracao(minutosHoje) })
                : t('onboardingV2.metaTexto')}
            </Text>
            <Button variant="secondary" size="medium" icon={null} label={t('onboardingV2.definirMeta')} onPress={() => setDefinindoMeta(true)} />
          </View>
        ) : null}
        {!convidarParaMeta && metaAlcancada && metaDoDia !== null ? (
          <MetaDiariaBloco metaH={metaDoDia} minutosHoje={minutosHoje} alcancada onAbrirFolha={() => setFolhaMetaAberta(true)} />
        ) : null}
      </ScrollView>

      <View style={styles.rodape}>
        {souvenir ? (
          <>
            <Button label={t('pouso.verSouvenirs', { cidade })} onPress={abrirLoja} />
            <Button variant="link" size="medium" label={t('pouso.voltarAoInicio')} onPress={() => router.dismissTo('/')} style={{ alignSelf: 'center' }} />
          </>
        ) : (
          <Button variant={pousou ? 'primary' : 'secondary'} label={t('pouso.voltarAoInicio')} onPress={() => router.dismissTo('/')} />
        )}
      </View>

      {metaAlcancada && metaDoDia !== null ? (
        <FolhaMetaDiaria
          visivel={folhaMetaAberta}
          metaH={metaDoDia}
          jaResgatado={jaResgatado}
          resgatando={resgatar.isPending}
          classe={classeAtual}
          onResgatar={handleResgatarMeta}
          onFechar={() => setFolhaMetaAberta(false)}
        />
      ) : null}
      {convidarParaMeta ? (
        <FolhaAlterarMeta
          visivel={definindoMeta}
          metaAtual={null}
          minutosQueContam={minutosHoje}
          podeSalvar={podeSalvar}
          classe={classeAtual}
          onSalvar={(novaMeta) => {
            if (!salvarMeta(novaMeta)) return false;
            router.dismissTo('/');
            return true;
          }}
          onFechar={() => setDefinindoMeta(false)}
        />
      ) : null}
    </View>
  );
}

function Bloco({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <View style={styles.bloco}>
      <Text variant="Nav/Title 20" tone="onPaper" style={{ fontWeight: '500' }}>
        {valor}
      </Text>
      <Text variant="Caption/Regular 12" style={styles.textoPapel}>
        {rotulo}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: color.bg.app, paddingHorizontal: screenGutter },
  resumo: { flex: 1 },
  conteudo: { paddingVertical: space[12], paddingHorizontal: space[2], gap: space[16] },
  rodape: { paddingTop: space[8], paddingHorizontal: space[2], gap: space[6] },
  cabecalhoLinha: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  callsignBadge: { paddingVertical: 2, paddingHorizontal: space[6], borderRadius: radius.xs, backgroundColor: color.surface.card },
  cartaoPlus: { backgroundColor: color.accent.container, borderRadius: radius.card + space[2] },
  cartaoPapel: {
    backgroundColor: color.surface.paper,
    borderRadius: radius.card + space[2],
    paddingHorizontal: space[20],
    paddingVertical: space[16],
    gap: space[12],
  },
  areaDoCarimbo: { paddingVertical: space[6], alignItems: 'center' },
  legenda: { alignItems: 'center', gap: space[2] },
  tituloPapel: { fontSize: 15, textAlign: 'center' },
  textoPapel: { color: color.cartao.textoSecundario, textAlign: 'center' },
  grade: { flexDirection: 'row', alignItems: 'center' },
  divisorVerticalPapel: { width: 1, height: space[28], backgroundColor: color.carimbo.bordaDoPapel },
  bloco: { flex: 1, alignItems: 'center', gap: space[2], paddingHorizontal: space[4] },
  faixaPlus: { textAlign: 'center', paddingVertical: space[10], paddingHorizontal: space[12] },
  aviso: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space[8] },
  linhaDiario: { flexDirection: 'row', alignItems: 'center', gap: space[10], minHeight: space[48], paddingHorizontal: space[4] },
  checkCirculo: {
    width: space[20],
    height: space[20],
    borderRadius: radius.full,
    backgroundColor: color.status.successContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkNeutro: { backgroundColor: color.surface.card },
});
