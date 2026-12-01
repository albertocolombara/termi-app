/**
 * M5 · Ajustes. PRD: RF-44, RN-07 (intervalo do serviço de bordo), RN-18.
 * Só os ajustes que já fazem efeito no app. Os que dependem de recursos ainda não feitos
 * (avisos do comandante, lembrete de voo, manter tela ligada, reduzir movimento do app,
 * conta, restaurar compras, voos perto de você) entram junto com eles. Exportar e apagar dados: FolhaDados (UC-16).
 */
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mostrarFerramentasDev } from '@/config/env';
import { useVoosEncerrados } from '@/data/historico/useHistorico';
import { useResgateDoDia } from '@/data/meta/useMetaDiaria';
import { useAjustes } from '@/data/preferencias/ajustes';
import { useOnboarding } from '@/data/preferencias/onboarding';
import { useSomDeFundo } from '@/data/preferencias/somDeFundo';
import { estatisticas } from '@/domain/historico/estatisticas';
import { chaveDoDia, metaDiariaAlcancada } from '@/domain/meta/metaDiaria';
import type { MetaDiariaH } from '@/domain/onboarding/plano';
import type { IntervaloServicoDeBordo } from '@/domain/sessao/pausas';
import { somEmUso } from '@/domain/sons/catalogo';
import { BottomSheet, color, ListOption, screenGutter, Slider, space, TopBar } from '@/ds';
import { FolhaAlterarMeta } from '@/features/meta/FolhaAlterarMeta';
import { FolhaSons } from '@/features/voo/FolhaSons';
import { t, useIdioma, type ChaveDeTexto, type PreferenciaDeIdioma } from '@/i18n';
import { useClasse, useTrocarClasseDeTeste } from '@/services/compras';

import { FolhaDados } from './FolhaDados';
import { LinhaComInterruptor, LinhaComValor, Secao } from './Grupo';
import { MedidorDeDados } from './MedidorDeDados';
import { MedidorDeMemoria } from './MedidorDeMemoria';

type DesempenhoDaJanela = 'economico' | 'padrao' | 'fluido';

const DESEMPENHOS: {
  valor: DesempenhoDaJanela;
  nome: ChaveDeTexto;
  descricao: ChaveDeTexto;
  aplicar: { economiaDeBateria: boolean; qualidadeDaJanela: 'automatica' | 'alta' | 'economica'; janelaFluida: boolean };
}[] = [
  {
    valor: 'economico',
    nome: 'ajustes.desempenho.economico',
    descricao: 'ajustes.desempenho.economicoDescricao',
    aplicar: { economiaDeBateria: true, qualidadeDaJanela: 'economica', janelaFluida: false },
  },
  {
    valor: 'padrao',
    nome: 'ajustes.desempenho.padrao',
    descricao: 'ajustes.desempenho.padraoDescricao',
    aplicar: { economiaDeBateria: false, qualidadeDaJanela: 'automatica', janelaFluida: false },
  },
  {
    valor: 'fluido',
    nome: 'ajustes.desempenho.fluido',
    descricao: 'ajustes.desempenho.fluidoDescricao',
    aplicar: { economiaDeBateria: false, qualidadeDaJanela: 'alta', janelaFluida: true },
  },
];

type Folha = 'meta' | 'intervalo' | 'som' | 'desempenho' | 'idioma' | 'dados' | null;

const OPCOES_IDIOMA: { valor: PreferenciaDeIdioma; nome: ChaveDeTexto }[] = [
  { valor: 'auto', nome: 'ajustes.idiomaAuto' },
  { valor: 'pt-BR', nome: 'ajustes.idiomaPtBR' },
  { valor: 'en', nome: 'ajustes.idiomaEn' },
];

export function TelaAjustes() {
  const insets = useSafeAreaInsets();
  const a = useAjustes();
  const metaDiariaH = useOnboarding((s) => s.metaDiariaH);
  const mudarOnboarding = useOnboarding((s) => s.mudar);
  const voos = useVoosEncerrados();
  const [agora] = useState(() => Date.now());
  const resgateHoje = useResgateDoDia(chaveDoDia(agora));
  const hojeStats = estatisticas(voos.data ?? [], 'dia', agora);
  const metaEfetivaHoje = (resgateHoje.data?.metaH ?? metaDiariaH) as MetaDiariaH | null;
  const metaBloqueadaHoje = metaEfetivaHoje !== null && (!!resgateHoje.data || metaDiariaAlcancada(hojeStats.minutos, metaEfetivaHoje));
  const som = useSomDeFundo();
  const classe = useClasse();
  const trocarClasse = useTrocarClasseDeTeste();
  const { preferencia: idiomaPref, idioma: idiomaAtivo, escolher: escolherIdioma } = useIdioma();
  const [folha, setFolha] = useState<Folha>(null);
  const nomeIdiomaAtivo = idiomaAtivo === 'en' ? t('ajustes.idiomaEn') : t('ajustes.idiomaPtBR');
  const valorIdioma = idiomaPref === 'auto' ? `${t('ajustes.idiomaAuto')} (${nomeIdiomaAtivo})` : nomeIdiomaAtivo;
  const servicoLigado = a.servicoDeBordo !== 'desligado';
  const ultimoIntervalo: Exclude<IntervaloServicoDeBordo, 'desligado'> = a.servicoDeBordo === 50 ? 50 : 25;
  const somAtual = somEmUso(som.escolhido, classe);
  const temAlgumAviso = a.avisoDePouso || a.somDoServico;
  const desempenhoAtual: DesempenhoDaJanela = a.economiaDeBateria ? 'economico' : a.janelaFluida ? 'fluido' : 'padrao';
  const desempenho = DESEMPENHOS.find((d) => d.valor === desempenhoAtual) ?? DESEMPENHOS[1];

  return (
    <View style={{ flex: 1, backgroundColor: color.bg.app }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space[6], paddingBottom: insets.bottom + space[32], paddingHorizontal: screenGutter, gap: space[24] }}>
        <TopBar title={t('ajustes.titulo')} onBack={() => router.back()} />

        <Secao titulo={t('ajustes.voo')}>
          <LinhaComValor
            titulo={t('ajustes.metaDiaria')}
            descricao={metaBloqueadaHoje ? t('ajustes.metaBloqueadaHoje') : undefined}
            valor={metaEfetivaHoje === null ? t('onboardingV2.metaNaoDefinida') : t('ajustes.metaPorDia', { h: metaEfetivaHoje })}
            onPress={() => setFolha('meta')}
          />
          <LinhaComInterruptor
            titulo={t('ajustes.servicoDeBordo')}
            descricao={servicoLigado ? t('ajustes.servicoDeBordoDescricao', { min: a.servicoDeBordo as number }) : t('ajustes.servicoDeBordoDesligado')}
            valor={servicoLigado}
            onMudar={(v) => a.mudar({ servicoDeBordo: v ? ultimoIntervalo : 'desligado' })}
          />
          {servicoLigado ? (
            <LinhaComValor titulo={t('ajustes.intervalo')} valor={t('ajustes.aCada', { min: a.servicoDeBordo as number })} onPress={() => setFolha('intervalo')} />
          ) : null}
        </Secao>

        <Secao titulo={t('ajustes.somEAvisos')}>
          <LinhaComValor
            titulo={t('ajustes.somDeFundo')}
            valor={somAtual ? t(`sons.${somAtual}.nome` as ChaveDeTexto) : t('sons.nenhum')}
            onPress={() => setFolha('som')}
          />
          <LinhaComInterruptor
            titulo={t('ajustes.avisoDePouso')}
            descricao={t('ajustes.avisoDePousoDescricao')}
            valor={a.avisoDePouso}
            onMudar={(v) => a.mudar({ avisoDePouso: v })}
          />
          <LinhaComInterruptor
            titulo={t('ajustes.somDoServico')}
            descricao={t('ajustes.somDoServicoDescricao')}
            valor={a.somDoServico}
            onMudar={(v) => a.mudar({ somDoServico: v })}
          />
          {temAlgumAviso ? (
            <Slider label={t('ajustes.volumeDosAvisos')} value={a.volumeDosAvisos} onChange={(v) => a.mudar({ volumeDosAvisos: v })} style={{ paddingVertical: space[12] }} />
          ) : null}
        </Secao>

        <Secao titulo={t('ajustes.telaEBateria')}>
          <LinhaComValor
            titulo={t('ajustes.desempenhoDaJanela')}
            descricao={t(desempenho.descricao)}
            valor={t(desempenho.nome)}
            onPress={() => setFolha('desempenho')}
          />
          <LinhaComValor
            titulo={t('ajustes.idioma')}
            valor={valorIdioma}
            onPress={() => setFolha('idioma')}
          />
        </Secao>

        <Secao titulo={t('ajustes.contaEPrivacidade')}>
          <LinhaComValor
            titulo={t('ajustes.primeiraClasse')}
            descricao={mostrarFerramentasDev ? t('ajustes.primeiraClasseDescricao') : undefined}
            valor={classe === 'primeira' ? t('ajustes.classePrimeira') : t('ajustes.classeEconomica')}
            // No app de teste, troca a classe; nos outros, abre o Plus (paywall ou gerenciar).
            onPress={() => (mostrarFerramentasDev ? trocarClasse(classe === 'primeira' ? 'economica' : 'primeira') : router.push('/primeira-classe'))}
          />
          <LinhaComValor titulo={t('ajustes.seusDadosTitulo')} valor={t('ajustes.exportarOuApagar')} onPress={() => setFolha('dados')} />
        </Secao>

        {mostrarFerramentasDev ? <MedidorDeMemoria /> : null}
        {mostrarFerramentasDev ? <MedidorDeDados /> : null}
      </ScrollView>

      <FolhaAlterarMeta
        visivel={folha === 'meta'}
        metaAtual={metaEfetivaHoje}
        bloqueadaHoje={metaBloqueadaHoje}
        onSalvar={(novaMeta) => mudarOnboarding({ metaDiariaH: novaMeta })}
        onFechar={() => setFolha(null)}
      />

      <FolhaDados visivel={folha === 'dados'} onFechar={() => setFolha(null)} />

      <BottomSheet visible={folha === 'intervalo'} onClose={() => setFolha(null)} title={t('ajustes.intervalo')} subtitle={t('ajustes.intervaloSubtitulo')}>
        {([25, 50] as const).map((min) => (
          <ListOption
            key={min}
            icon="crewServiceTile"
            title={t('ajustes.aCada', { min })}
            description={min === 25 ? t('ajustes.intervalo25') : t('ajustes.intervalo50')}
            selected={a.servicoDeBordo === min}
            onPress={() => {
              a.mudar({ servicoDeBordo: min });
              setFolha(null);
            }}
          />
        ))}
      </BottomSheet>

      <BottomSheet visible={folha === 'desempenho'} onClose={() => setFolha(null)} title={t('ajustes.desempenhoDaJanela')} subtitle={t('ajustes.desempenhoSubtitulo')}>
        {DESEMPENHOS.map((d) => (
          <ListOption
            key={d.valor}
            icon="window"
            title={t(d.nome)}
            description={t(d.descricao)}
            selected={desempenhoAtual === d.valor}
            onPress={() => {
              a.mudar(d.aplicar);
              setFolha(null);
            }}
          />
        ))}
      </BottomSheet>

      <BottomSheet visible={folha === 'idioma'} onClose={() => setFolha(null)} title={t('ajustes.idioma')} subtitle={t('ajustes.idiomaSubtitulo')}>
        {OPCOES_IDIOMA.map((op) => (
          <ListOption
            key={op.valor}
            icon="globe"
            title={t(op.nome)}
            description={op.valor === 'auto' ? t('ajustes.idiomaAutoDescricao', { atual: nomeIdiomaAtivo }) : undefined}
            selected={idiomaPref === op.valor}
            onPress={() => {
              setFolha(null);
              escolherIdioma(op.valor);
            }}
          />
        ))}
      </BottomSheet>

      <FolhaSons
        visivel={folha === 'som'}
        classe={classe}
        emUso={somAtual}
        volume={som.volume}
        onEscolher={som.escolher}
        onVolume={som.ajustarVolume}
        onPrimeiraClasse={() => {
          setFolha(null);
          router.push('/primeira-classe');
        }}
        onFechar={() => setFolha(null)}
      />
    </View>
  );
}
