import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { migrar } from '@/data/db/migracoes';
import { queryClient } from '@/data/remote/queryClient';
import { Button, color, screenGutter, space, Suitcase, Text } from '@/ds';
import { t, useIdioma } from '@/i18n';
import { SomDoVoo } from '@/features/voo/SomDoVoo';
import { mostrarFerramentasDev } from '@/config/env';
import { configurarAvisos } from '@/services/avisos';
import { instalarDiagnostico, registrarAvisosRecebidos } from '@/services/diagnostico';
import { instalarMedidorDeDados } from '@/services/rede/medidor';

// Builds de teste: medidor de dados baixados nos Ajustes (consumo de dados, build-37).
if (mostrarFerramentasDev) instalarMedidorDeDados();
// Builds de teste: guarda o último erro fatal de JS para a tela Diagnóstico (build-72).
if (mostrarFerramentasDev) {
  instalarDiagnostico();
  registrarAvisosRecebidos();
}

export default function RootLayout() {
  const reduced = useReducedMotion();
  const idioma = useIdioma((s) => s.idioma);

  useEffect(() => {
    configurarAvisos().catch(() => {});
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.bg.app }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <SQLiteProvider databaseName="termi.db" onInit={(db) => migrar(db).then(() => undefined)}>
            <StatusBar style="light" />
            <SomDoVoo />
            <Stack
              key={idioma}
              screenOptions={{
                headerShown: false,
                animation: reduced ? 'fade' : 'default',
                contentStyle: { backgroundColor: color.bg.app },
              }}
            />
          </SQLiteProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Fallback global de erro de renderização do Expo Router: mantém o app recuperável sem tela branca/crash seco. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.erroTela}>
      <View style={styles.erroCorpo}>
        <Suitcase size={48} />
        <Text variant="Heading/Sheet 22" style={{ textAlign: 'center' }} accessibilityRole="header">
          {t('erroGlobal.titulo')}
        </Text>
        <Text variant="Body/Medium 14" tone="secondary" style={{ textAlign: 'center' }}>
          {t('erroGlobal.texto')}
        </Text>
      </View>
      <Button icon={null} label={t('embarque.tentarDeNovo')} onPress={retry} />
    </View>
  );
}

const styles = StyleSheet.create({
  erroTela: {
    flex: 1,
    backgroundColor: color.bg.app,
    paddingHorizontal: screenGutter,
    paddingVertical: space[40],
    justifyContent: 'space-between',
  },
  erroCorpo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[12],
  },
});
