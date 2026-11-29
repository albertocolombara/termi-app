/**
 * 02 · Partidas. PRD: RF-12, RF-13, RN-02, RN-12, RN-20; UC-02.
 * Voos no ar que pousam a até 10 min do tempo escolhido, do mais próximo; filtros de região e
 * filtro Plus "Faltam na mala" (destinos com souvenir disponível ainda não coletado);
 * cauda com a bandeira do país da companhia. Estados: carregando, erro, nenhum voo (tempos próximos), voo de ontem.
 */
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCatalogo } from '@/data/colecao/catalogo';
import { useSouvenirsNaMala } from '@/data/historico/useHistorico';
import { useVoosDisponiveis } from '@/data/voos/useVoos';
import { temposProximos, voosElegiveis, TOLERANCIA_ELEGIVEL_MIN } from '@/domain/voos/elegibilidade';
import { filtrarDestinosFaltantesNaMala, filtrarPorRegiao, filtrosDisponiveis, type FiltroDeRegiao } from '@/domain/voos/regioes';
import { Button, CabecalhoDoPainel, Chip, color, InfoBanner, LinhaDoPainel, LinhaDoPainelSkeleton, Plus, radius, screenGutter, SectionHeader, Skeleton, space, Text, TopBar } from '@/ds';
import { t, type ChaveDeTexto } from '@/i18n';
import { useClasse } from '@/services/compras';

import { codigoDoLugar, duracao, duracaoCompacta, duracaoPorExtenso, nomeDoLugar } from './formato';
import { useNovoVoo } from './novoVoo';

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

export function TelaPartidas() {
  const insets = useSafeAreaInsets();
  const classe = useClasse();
  const plus = classe === 'primeira';
  const { tempoMin, setTempo, setVoo } = useNovoVoo();
  const [filtro, setFiltro] = useState<FiltroDeRegiao>('qualquer');
  const [soFaltamNaMala, setSoFaltamNaMala] = useState(false);
  const q = useVoosDisponiveis();
  const catalogo = useCatalogo();
  const mala = useSouvenirsNaMala();
  const agora = q.data?.consultadoEm ?? 0;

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

  const elegiveis = useMemo(() => voosElegiveis(q.data?.voos ?? [], tempoMin, agora, classe), [q.data, tempoMin, agora, classe]);
  const filtros = useMemo(() => filtrosDisponiveis(elegiveis), [elegiveis]);
  const filtroAtivo = filtros.includes(filtro) ? filtro : 'qualquer';
  const filtroMalaAtivo = plus && soFaltamNaMala;

  const lista = useMemo(() => {
    const porRegiao = filtrarPorRegiao(elegiveis, filtroAtivo);
    return filtroMalaAtivo ? filtrarDestinosFaltantesNaMala(porRegiao, paisesNoCatalogo, paisesNaMala) : porRegiao;
  }, [elegiveis, filtroAtivo, filtroMalaAtivo, paisesNoCatalogo, paisesNaMala]);

  const sugestoes = useMemo(() => temposProximos(q.data?.voos ?? [], tempoMin, agora, classe), [q.data, tempoMin, agora, classe]);

  const escolher = (hex: string) => {
    setVoo(hex);
    router.push('/voo/cartao');
  };

  const tocarFiltroMala = () => {
    if (!plus) {
      router.push('/primeira-classe');
      return;
    }
    setSoFaltamNaMala((v) => !v);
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
              {t('partidas.temposComVoos')}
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
  else if (filtroMalaAtivo && lista.length === 0)
    vazio = (
      <View style={{ gap: space[12] }}>
        <InfoBanner message={t('partidas.nenhumFaltandoNaMala', { tempo: duracao(tempoMin) })} />
        <Button
          variant="secondary"
          size="medium"
          icon={null}
          label={t('partidas.verTodosOsVoos')}
          onPress={() => {
            setSoFaltamNaMala(false);
            setFiltro('qualquer');
          }}
        />
      </View>
    );

  const mostrarFiltros = !q.isPending && !q.isError && elegiveis.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg.app }}>
      <FlashList
        data={q.isPending || vazio ? [] : lista}
        keyExtractor={(e) => e.voo.hex}
        contentContainerStyle={{ paddingTop: insets.top + space[6], paddingBottom: insets.bottom + 160 }}
        ListHeaderComponent={
          <View style={{ gap: space[20] }}>
            <View style={{ paddingHorizontal: screenGutter }}>
              <TopBar title={t('partidas.voltarTempo')} onBack={() => router.back()} time={duracaoCompacta(tempoMin)} step={2} />
            </View>
            <View style={{ gap: space[12] }}>
              <SectionHeader title={t('partidas.titulo')} />
              <View style={{ gap: space[20] }}>
                <Text variant="Body/Large 16" tone="tertiary" style={{ paddingHorizontal: screenGutter }}>
                  {t('partidas.subtitulo', { de: duracao(Math.max(15, tempoMin - TOLERANCIA_ELEGIVEL_MIN)), ate: duracao(tempoMin + TOLERANCIA_ELEGIVEL_MIN), tempo: duracao(tempoMin) })}
                </Text>
                {q.isPending ? (
                  <View style={{ flexDirection: 'row', gap: space[8], paddingHorizontal: screenGutter }}>
                    <Skeleton width={132} height={36} borderRadius={radius.full} />
                    <Skeleton width={104} height={36} borderRadius={radius.full} />
                    <Skeleton width={84} height={36} borderRadius={radius.full} />
                  </View>
                ) : mostrarFiltros ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[8], paddingHorizontal: screenGutter }}>
                    <Chip
                      label={t('partidas.faltamNaMala')}
                      selected={filtroMalaAtivo}
                      trailing={!plus ? <Plus tamanho="pequeno" /> : undefined}
                      onPress={tocarFiltroMala}
                    />
                    {filtros.map((f) => (
                      <Chip key={f} label={t(ROTULO[f])} selected={f === filtroAtivo} onPress={() => setFiltro(f)} />
                    ))}
                  </ScrollView>
                ) : null}
              </View>
            </View>
            {q.data?.origem === 'ontem' ? (
              <View style={{ paddingHorizontal: screenGutter }}>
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
              onPress={() => escolher(item.voo.hex)}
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
