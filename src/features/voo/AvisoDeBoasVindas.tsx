/**
 * Boas-vindas do voo (RF-24) com cara de notificação: aparece no começo do voo e pode ser fechada

 * com um toque (ou some sozinha depois de 90 s, quem decide é a tela).
 */
import { t } from '@/i18n';

import { AvisoNoApp } from './AvisoNoApp';

export function AvisoDeBoasVindas({ voo, onFechar }: { voo: string; onFechar: () => void }) {
  return (
    <AvisoNoApp
      titulo={t('emVoo.boasVindasTitulo', { voo })}
      texto={t('emVoo.boasVindasTexto')}
      rotuloFechar={t('emVoo.fecharBoasVindas')}
      onFechar={onFechar}
    />
  );
}
