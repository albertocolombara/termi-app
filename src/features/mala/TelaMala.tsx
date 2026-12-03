/**
 * M1 · Sua mala (Figma v4 Clean: M1 Souvenirs + M1c Insígnias). PRD: RF-30, RN-14, RN-15, RN-16, RN-17; UC-09.
 *
 * Arquitetura extensível por abas horizontais de coleção: hoje Souvenirs (medalhas dos países)
 * e Insígnias (emblemas 3D de cada status de viajante; todo usuário começa com Turista · Cobre).
 * Novas coleções futuras (moedas de cidade, adesivos, raros) entram como novas pílulas na mesma faixa.
 */
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { souvenirArquivado, useCatalogo } from '@/data/colecao/catalogo';
import { useContagens, useSouvenirsNaMala, useVoosEncerrados } from '@/data/historico/useHistorico';
import { resumoDoDiario } from '@/domain/historico/historico';
import { NIVEIS, statusDeViajante } from '@/domain/status/niveis';
import { color, haptic, Icon, Plus, radius, screenGutter, space, Suitcase, Text, TopBar } from '@/ds';
import { Medalha } from '@/features/loja/Medalha';
import { EmblemaDeNivel } from '@/features/milhas/EmblemaDeNivel';
import { locale, t } from '@/i18n';
import { useClasse } from '@/services/compras';

import { insigniaDoNivel, nomeDoNivel } from './insignias';

type AbaColecao = 'souvenirs' | 'insignias';

export function TelaMala({ abaInicial = 'souvenirs' }: { abaInicial?: AbaColecao }) {
  const insets = useSafeAreaInsets();
  const plus = useClasse() === 'primeira';
  const [aba, setAba] = useState<AbaColecao>(abaInicial);
  const naMala = new Set(useSouvenirsNaMala().data ?? []);
  const catalogo = useCatalogo(naMala);
  const atuais = catalogo.filter((s) => !souvenirArquivado(s.id));
  const adquiridosAtuais = atuais.filter((s) => naMala.has(s.id)).length;
  const contagens = useContagens();
  const voos = useVoosEncerrados();

  const saldo = contagens.data?.saldo ?? 0;
  const milhas = resumoDoDiario(voos.data ?? []).milhas + (contagens.data?.milhasBonus ?? 0);
  const status = statusDeViajante(milhas);
  const insigniasConquistadas = NIVEIS.filter((n) => milhas >= n.milhas).length;

  const vaziaSouvenirs = naMala.size === 0;
  const progressoSouvenirs = atuais.length > 0 ? adquiridosAtuais / atuais.length : 0;
  const progressoInsignias = NIVEIS.length > 0 ? Math.min(1, insigniasConquistadas / NIVEIS.length) : 0;

  const selecionarAba = (nova: AbaColecao) => {
    if (nova !== aba) haptic.selecao();
    setAba(nova);
  };

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={[styles.conteudo, { paddingTop: insets.top + space[6], paddingBottom: insets.bottom + space[24] }]}
    >
      <View style={{ gap: space[20] }}>
        <TopBar
          title={t('mala.titulo')}
          onBack={() => router.back()}
          saldo={t('mala.saldo', { valor: saldo.toLocaleString(locale()) })}
        />

        {/* Faixa horizontal extensível de coleções */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space[8], paddingHorizontal: screenGutter }}
          style={{ marginHorizontal: -screenGutter }}
        >
          <AbaPill
            rotulo={t('mala.abaSouvenirs')}
            contagem={`${adquiridosAtuais}/${atuais.length}`}
            ativa={aba === 'souvenirs'}
            onPress={() => selecionarAba('souvenirs')}
          />
          <AbaPill
            rotulo={t('mala.abaInsignias')}
            contagem={`${insigniasConquistadas}/${NIVEIS.length}`}
            ativa={aba === 'insignias'}
            onPress={() => selecionarAba('insignias')}
          />
        </ScrollView>

        {aba === 'souvenirs' ? (
          <View style={{ gap: space[20] }}>
            <BarraProgresso
              rotulo={t('mala.contagem', { n: adquiridosAtuais, total: atuais.length })}
              progresso={progressoSouvenirs}
            />

            <View style={styles.gradeSouvenirs}>
              {catalogo.map((s) => {
                const tem = naMala.has(s.id);
                const nome = (
                  <Text variant="Caption/Regular 12" tone={tem ? 'primary' : 'muted'} numberOfLines={1}>
                    {s.nome}
                  </Text>
                );
                return tem ? (
                  <Pressable
                    key={s.id}
                    style={({ pressed }) => [styles.espacoSouvenir, pressed && { opacity: 0.85 }]}
                    accessibilityRole="button"
                    accessibilityLabel={t('mala.abrirSouvenir', { nome: s.nome })}
                    onPress={() => router.push({ pathname: '/mala/[id]', params: { id: s.id } })}
                  >
                    <Medalha souvenir={s} tamanho={64} />
                    {nome}
                  </Pressable>
                ) : (
                  <View key={s.id} style={styles.espacoSouvenir} accessible accessibilityLabel={s.nome}>
                    <View style={[styles.encaixe, styles.encaixeVazio]} />
                    {nome}
                  </View>
                );
              })}
              <View style={styles.espacoSouvenir} accessible accessibilityLabel={t('mala.emBreve')}>
                <View style={[styles.encaixe, styles.encaixeEmBreve]} />
                <Text variant="Caption/Regular 12" tone="muted">
                  {t('mala.emBreve')}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={plus ? `${t('mala.lojas')}. ${t('mala.lojasDescricao')}` : `${t('mala.lojas')}, Plus. ${t('mala.lojasDescricao')}`}
              onPress={() => router.push('/loja')}
              style={({ pressed }) => [styles.cardRodape, pressed && { opacity: 0.85 }]}
            >
              <Icon name="suitcaseLine" />
              <View style={{ flex: 1, gap: space[2] }}>
                <View style={styles.tituloDasLojas}>
                  <Text variant="Body/Large Medium 16">{t('mala.lojas')}</Text>
                  {plus ? null : <Plus tamanho="pequeno" />}
                </View>
                <Text variant="Body/Small 13" tone="tertiary" numberOfLines={1}>
                  {t('mala.lojasDescricao')}
                </Text>
              </View>
              <Icon name="chevronRight" />
            </Pressable>

            {vaziaSouvenirs ? (
              <View style={styles.aviso}>
                <Suitcase size={36} />
                <View style={{ flex: 1, gap: space[2] }}>
                  <Text variant="Label/Strong 14">{t('mala.vaziaTitulo')}</Text>
                  <Text variant="Body/Small 13" tone="tertiary">
                    {t('mala.vaziaTexto')}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={{ gap: space[20] }}>
            <BarraProgresso
              rotulo={t('mala.contagemInsignias', { n: insigniasConquistadas, total: NIVEIS.length })}
              progresso={progressoInsignias}
            />

            {/* Grade 3 colunas sem bordas (contraste tonal v4 Clean) */}
            <View style={styles.gradeInsignias}>
              {NIVEIS.map((n) => {
                const conquistada = milhas >= n.milhas;
                const meta = insigniaDoNivel(n.id);
                const nome = nomeDoNivel(n.id);
                const rotulo = meta.nomeCurto ?? nome;
                const sub = conquistada ? meta.material : `${n.milhas.toLocaleString(locale())} mi`;

                return (
                  <Pressable
                    key={n.id}
                    accessibilityRole="button"
                    accessibilityLabel={t('mala.abrirInsignia', { nome, material: meta.material })}
                    onPress={() => router.push({ pathname: '/mala/insignia/[id]', params: { id: n.id } })}
                    style={({ pressed }) => [
                      styles.celulaInsignia,
                      conquistada ? styles.celulaDesbloqueada : styles.celulaBloqueada,
                      pressed && { opacity: 0.82 },
                    ]}
                  >
                    <View style={styles.vitrineGema}>
                      {conquistada ? (
                        <Svg width={68} height={68} style={StyleSheet.absoluteFill}>
                          <Defs>
                            <RadialGradient id={`luz-${n.id}`} cx="50%" cy="50%" rx="50%" ry="50%">
                              <Stop offset="0" stopColor={meta.luz} stopOpacity={0.28} />
                              <Stop offset="1" stopColor={meta.luz} stopOpacity={0} />
                            </RadialGradient>
                          </Defs>
                          <Ellipse cx={34} cy={34} rx={32} ry={32} fill={`url(#luz-${n.id})`} />
                        </Svg>
                      ) : null}
                      <EmblemaDeNivel nivel={n.id} tamanho={60} apagado={!conquistada} />
                    </View>
                    <View style={{ alignItems: 'center', gap: 2 }}>
                      <Text variant="Caption/Medium 12" tone={conquistada ? 'primary' : 'muted'} numberOfLines={1} style={{ fontSize: 13 }}>
                        {rotulo}
                      </Text>
                      <Text
                        variant="Caption/Regular 12"
                        style={{ fontSize: 11, color: conquistada ? meta.luz : color.text.disabled }}
                        numberOfLines={1}
                      >
                        {sub}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Atalho contextual para o progresso de milhas */}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/milhas')}
              style={({ pressed }) => [styles.cardRodape, pressed && { opacity: 0.85 }]}
            >
              <EmblemaDeNivel nivel={status.atual.id} tamanho={32} />
              <View style={{ flex: 1, gap: space[2] }}>
                <Text variant="Body/Large Medium 16">{t('mala.progressoMilhas')}</Text>
                <Text variant="Body/Small 13" tone="tertiary" numberOfLines={1}>
                  {status.proximo
                    ? t('mala.faltamParaInsignia', {
                        milhas: status.faltam.toLocaleString(locale()),
                        material: insigniaDoNivel(status.proximo.id).material,
                      })
                    : t('mala.todasInsignias')}
                </Text>
              </View>
              <Icon name="chevronRight" />
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function AbaPill({ rotulo, contagem, ativa, onPress }: { rotulo: string; contagem: string; ativa: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: ativa }}
      onPress={onPress}
      style={({ pressed }) => [styles.abaPill, ativa && styles.abaPillAtiva, pressed && { opacity: 0.82 }]}
    >
      <Text variant={ativa ? 'Label/Strong 14' : 'Label/Medium 14'} tone={ativa ? 'accent' : 'secondary'}>
        {rotulo}
      </Text>
      <Text variant="Caption/Regular 12" tone={ativa ? 'accent' : 'muted'} style={{ opacity: ativa ? 0.8 : 0.7 }}>
        {contagem}
      </Text>
    </Pressable>
  );
}

function BarraProgresso({ rotulo, progresso }: { rotulo: string; progresso: number }) {
  const pct = Math.round(progresso * 100);
  return (
    <View style={{ gap: space[10] }}>
      <View style={styles.linha}>
        <Text variant="Label/Medium 14" tone="secondary">
          {rotulo}
        </Text>
        <Text variant="Caption/Regular 12" tone="tertiary">
          {`${pct}%`}
        </Text>
      </View>
      <View style={styles.trilho}>
        <View style={[styles.trilhoPreenchido, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: color.bg.app },
  conteudo: { flexGrow: 1, gap: space[24], paddingHorizontal: screenGutter },
  abaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[6],
    paddingVertical: space[8],
    paddingHorizontal: space[14],
    borderRadius: radius.full,
    backgroundColor: color.surface.card,
  },
  abaPillAtiva: {
    backgroundColor: color.accent.container,
    borderWidth: 1,
    borderColor: color.accent.default,
  },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  trilho: { height: 3, borderRadius: radius.full, backgroundColor: color.surface.default, overflow: 'hidden' },
  trilhoPreenchido: { height: '100%', borderRadius: radius.full, backgroundColor: color.accent.default },
  gradeSouvenirs: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space[16] },
  espacoSouvenir: { width: '25%', alignItems: 'center', gap: space[6] },
  encaixe: { width: 64, height: 64, borderRadius: 32 },
  encaixeVazio: { backgroundColor: color.surface.subtle },
  encaixeEmBreve: { backgroundColor: color.surface.cardMuted, opacity: 0.6 },
  gradeInsignias: { flexDirection: 'row', flexWrap: 'wrap', gap: space[10] },
  celulaInsignia: {
    width: '31.2%',
    flexGrow: 0,
    alignItems: 'center',
    gap: space[8],
    paddingTop: space[14],
    paddingBottom: space[12],
    paddingHorizontal: space[6],
    borderRadius: radius.card,
  },
  celulaDesbloqueada: { backgroundColor: color.surface.card },
  celulaBloqueada: { backgroundColor: color.surface.cardMuted },
  vitrineGema: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center' },
  cardRodape: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[12],
    minHeight: 68,
    paddingVertical: space[14],
    paddingHorizontal: space[16],
    borderRadius: radius.card,
    backgroundColor: color.surface.card,
  },
  tituloDasLojas: { flexDirection: 'row', alignItems: 'center', gap: space[8] },
  aviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[14],
    paddingVertical: space[14],
    paddingHorizontal: space[16],
    borderRadius: radius.card,
    backgroundColor: color.surface.cardMuted,
  },
});
