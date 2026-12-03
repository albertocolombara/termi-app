import { locale } from '@/i18n';

export function formatarDataCurta(ms: number | null): string {
  if (ms === null) return '—';
  try {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' })
      .format(new Date(ms))
      .replace(/\.(\s|$)/g, '$1');
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}
