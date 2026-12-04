/**
 * 02 · Partidas. PRD: RF-10, RF-12, RF-13, RN-02, RN-12, RN-20; UC-02.
 * Voos no ar que pousam a até 10 min do tempo escolhido, do mais próximo; filtros de região e
 * filtros Plus de mala, passaporte e luz na janela;
 * cauda com a bandeira do país da companhia. Estados: carregando, erro, nenhum voo (tempos próximos), voo de ontem.
 */
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCatalogo } from '@/data/colecao/catalogo';
import { useCarimbos, useSouvenirsNaMala } from '@/data/historico/useHistorico';
import { useVoosDisponiveis } from '@/data/voos/useVoos';
import type { Voo } from '@/domain/voos/tipos';
import { temposProximos, voosElegiveis, TOLERANCIA_ELEGIVEL_MIN } from '@/domain/voos/elegibilidade';
import { FILTROS_PLUS_INICIAIS, filtrarPorLuz, filtrarPorPaisNovo, temFiltroPlus, type FiltrosPlus } from '@/domain/voos/filtrosDePartidas';
import { filtrarDestinosFaltantesNaMala, filtrarPorRegiao, filtrosDisponiveis, type FiltroDeRegiao } from '@/domain/voos/regioes';
import { Button, CabecalhoDoPainel, Chip, color, InfoBanner, LinhaDoPainel, LinhaDoPainelSkeleton, radius, screenGutter, SectionHeader, Skeleton, space, Text, TopBar } from '@/ds';
import { t } from '@/i18n';
import { useClasse } from '@/services/compras';

import { FiltrosDePartidas } from './FiltrosDePartidas';
import { codigoDoLugar, duracao, duracaoCompacta, duracaoPorExtenso, nomeDoLugar } from './formato';
import { useNovoVoo } from './novoVoo';

export function TelaPartidas() {
  const insets = useSafeAreaInsets();
  const classe = useClasse();
  const plus = classe === 'primeira';
  const { tempoMin, setTempo, setVoo } = useNovoVoo();
  const [filtro, setFiltro] = useState<FiltroDeRegiao>('qualquer');
  const [filtrosPlus, setFiltrosPlus] = useState<FiltrosPlus>(FILTROS_PLUS_INICIAIS);
  const q = useVoosDisponiveis();
  const catalogo = useCatalogo();
  const mala = useSouvenirsNaMala();
  const carimbos = useCarimbos();
  const agora = q.data?.consultadoEm ?? 0;
  const passaporte = carimbos.data !== undefined ? 'pronto' : carimbos.isFetching || carimbos.isPending ? 'carregando' : 'erro';

  const { paisesNoCatalogo, paisesNaMala } = useMemo(() => {
    const porId = new Map(catalogo.map((s) => [s.id, s.pais.toUpperCase()]));
    const noCatalogo = new Set(catalogo.map((s) => s.pais.toUpperCase()));
    const naMala = new Set<string>();
    for (const souvenirId of mala.data ?? []) {
      const pais = porId.get(souvenirId);
      if (pais) naMala.add(pais);
    }
    return { paisesNoCatalogo: noCatalogo, paisesNaMala: naMala };
  }, [catalogo, mala.data]);

  const paisesVisitados = useMemo(() => {
    if (!carimbos.data) return null;
    return new Set(carimbos.data.map(({ pais }) => pais?.trim().toUpperCase()).filter((pais): pais is string => !!pais));
  }, [carimbos.data]);

  const elegiveis = useMemo(() => voosElegiveis(q.data?.voos ?? [], tempoMin, agora, classe), [q.data, tempoMin, agora, classe]);
  const filtros = useMemo(() => filtrosDisponiveis(elegiveis), [elegiveis]);
  const filtroAtivo = filtros.includes(filtro) ? filtro : 'qualquer';
  const filtrosPlusAtivos = plus ? filtrosPlus : FILTROS_PLUS_INICIAIS;
  const soFiltroMala = filtrosPlusAtivos.mala && !filtrosPlusAtivos.paisNovo && filtrosPlusAtivos.luz === 'qualquer';

  const lista = useMemo(() => {
    let voos = filtrarPorRegiao(elegiveis, filtroAtivo);
    if (filtrosPlusAtivos.mala) voos = filtrarDestinosFaltantesNaMala(voos, paisesNoCatalogo, paisesNaMala);
    if (filtrosPlusAtivos.paisNovo && paisesVisitados) voos = filtrarPorPaisNovo(voos, paisesVisitados);
    return filtrarPorLuz(voos, filtrosPlusAtivos.luz, agora);
  }, [elegiveis, filtroAtivo, filtrosPlusAtivos, paisesNoCatalogo, paisesNaMala, paisesVisitados, agora]);

  const sugestoes = useMemo(() => temposProximos(q.data?.voos ?? [], tempoMin, agora, classe), [q.data, tempoMin, agora, classe]);

  const escolher = (voo: Voo) => {
    setVoo(voo);
    router.push('/voo/cartao');
  };

  let vazio = null;
  if (q.isError)
    vazio = (
      <View style={{ gap: space[12] }}>
        <InfoBanner message={t('dial.semInternet')} />
        <Button variant="secondary" size="medium" icon={null} label={t('embarque.tentarDeNovo')} loading={q.isFetching} onPress={() => q.refetch()} />
      </View>
    );
  else if (!q.isPending && elegiveis.length === 0)
    vazio = (
      <View style={{ gap: space[12] }}>
        <InfoBanner message={t('partidas.nenhum', { tempo: duracao(tempoMin) })} />
        {sugestoes.length > 0 ? (
          <View style={{ gap: space[8] }}>
            <Text variant="Label/Medium 14" tone="tertiary">
              {t(q.data?.origem === 'ontem' ? 'partidas.temposComVoosOntem' : 'partidas.temposComVoos')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[8] }}>
              {sugestoes.map((m) => (
                <Chip key={m} label={`${m} min`} onPress={() => setTempo(m)} />
              ))}
            </View>
          </View>
        ) : null}
      </View>
    );
  else if (temFiltroPlus(filtrosPlusAtivos) && lista.length === 0)
    vazio = (
      <View style={{ gap: space[12] }}>
        <InfoBanner message={t(soFiltroMala ? 'partidas.nenhumFaltandoNaMala' : 'partidas.nenhumComFiltrosPlus', { tempo: duracao(tempoMin) })} />
        <Button
          variant="secondary"
          size="medium"
          icon={null}
          label={t(soFiltroMala ? 'partidas.removerFiltroMala' : 'partidas.limparFiltrosPlus')}
          onPress={() => setFiltrosPlus(FILTROS_PLUS_INICIAIS)}
        />
      </View>
    );

  const mostrarLinhaDeFiltros = q.isPending || (!q.isError && elegiveis.length > 0);

  return (
    <View style={{ flex: 1, backgroundColor: color.bg.app }}>
      <FlashList
        data={q.isPending || vazio ? [] : lista}
        keyExtractor={(e) => e.voo.hex}
        contentContainerStyle={{ paddingTop: insets.top + space[6], paddingBottom: insets.bottom + 160 }}
        ListHeaderComponent={
          <View>
            <View style={{ paddingHorizontal: screenGutter, marginBottom: space[20] }}>
              <TopBar title={t('partidas.voltarTempo')} onBack={() => router.back()} time={duracaoCompacta(tempoMin)} step={2} />
            </View>
            <View style={{ gap: space[12], marginBottom: mostrarLinhaDeFiltros ? space[8] : space[20] }}>
              <SectionHeader title={t('partidas.titulo')} />
              <Text variant="Body/Large 16" tone="tertiary" style={{ paddingHorizontal: screenGutter }}>
                {t(q.data?.origem === 'ontem' ? 'partidas.subtituloOntem' : 'partidas.subtitulo', { de: duracao(Math.max(15, tempoMin - TOLERANCIA_ELEGIVEL_MIN)), ate: duracao(tempoMin + TOLERANCIA_ELEGIVEL_MIN), tempo: duracao(tempoMin) })}
              </Text>
            </View>
            {mostrarLinhaDeFiltros ? (
              <View style={{ marginBottom: space[8] }}>
                {q.isPending ? (
                  <View style={{ flexDirection: 'row', minHeight: space[48], alignItems: 'center', gap: space[8], paddingHorizontal: screenGutter }}>
                    <Skeleton width={144} height={36} borderRadius={radius.full} />
                    <Skeleton width={112} height={36} borderRadius={radius.full} />
                  </View>
                ) : (
                  <FiltrosDePartidas
                    regioes={filtros}
                    regiao={filtroAtivo}
                    filtrosPlus={filtrosPlusAtivos}
                    quantidadeDeVoos={lista.length}
                    passaporte={passaporte}
                    plus={plus}
                    onRegiao={setFiltro}
                    onAlterarFiltrosPlus={(alteracoes) => setFiltrosPlus((atuais) => ({ ...atuais, ...alteracoes }))}
                    onRecarregarPassaporte={() => void carimbos.refetch()}
                    onAbrirPlus={() => router.push('/primeira-classe')}
                  />
                )}
              </View>
            ) : null}
            {q.data?.origem === 'ontem' ? (
              <View style={{ paddingHorizontal: screenGutter, marginBottom: space[20] }}>
                <InfoBanner message={t('dial.vooDeOntem')} />
              </View>
            ) : null}
            {q.isPending ? (
              <View>
                <CabecalhoDoPainel voo={t('partidas.colunaVoo')} destino={t('partidas.colunaDestino')} tempo={t('partidas.colunaTempo')} />
                {(['74%', '58%', '82%', '64%', '70%', '54%'] as const).map((largura, i) => (
                  <LinhaDoPainelSkeleton key={i} alternado={i % 2 === 1} larguraDestino={largura} />
                ))}
              </View>
            ) : vazio ? (
              <View style={{ paddingHorizontal: screenGutter }}>{vazio}</View>
            ) : (
              <CabecalhoDoPainel voo={t('partidas.colunaVoo')} destino={t('partidas.colunaDestino')} tempo={t('partidas.colunaTempo')} />
            )}
          </View>
        }
        renderItem={({ item, index }) => {
          const destino = nomeDoLugar(item.voo.destino);
          return (
            <LinhaDoPainel
              codigo={item.voo.callsign}
              companhia={item.voo.companhiaNome}
              pais={item.voo.companhiaPais}
              destino={destino}
              rota={`${codigoDoLugar(item.voo.origem)} → ${codigoDoLugar(item.voo.destino)}`}
              tempo={duracao(item.minutosAtePouso)}
              alternado={index % 2 === 1}
              accessibilityLabel={t('partidas.linhaAcessivel', {
                voo: item.voo.callsign,
                destino,
                codigo: codigoDoLugar(item.voo.destino),
                tempo: duracaoPorExtenso(item.minutosAtePouso),
              })}
              onPress={() => escolher(item.voo)}
            />
          );
        }}
      />
      {/* Degradê: a lista continua por baixo (Figma: "Degradê · continuidade da lista") */}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 160, backgroundImage: `linear-gradient(180deg, transparent 0%, ${color.bg.app} 100%)` }}
      />
    </View>
  );
}
