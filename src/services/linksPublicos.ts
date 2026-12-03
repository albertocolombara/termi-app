import { Alert, Linking } from 'react-native';
import { t } from '@/i18n';

/** Destinos publicados pelo Termi, configurados por ambiente. */
const enderecos = {
  termos: process.env.EXPO_PUBLIC_TERMS_URL,
  privacidade: process.env.EXPO_PUBLIC_PRIVACY_URL,
  licencas: process.env.EXPO_PUBLIC_LICENSES_URL,
  suporte: process.env.EXPO_PUBLIC_SUPPORT_URL,
  loja: process.env.EXPO_PUBLIC_STORE_URL,
};

export function abrirLinkPublico(destino: keyof typeof enderecos, indisponivel: () => void) {
  const url = enderecos[destino]?.trim();
  if (!url) return indisponivel();
  Linking.openURL(url).catch(() => Alert.alert(t('comum.erroAbrirLink')));
}
