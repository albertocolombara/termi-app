import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Hora atual para as telas do voo, atualizada a cada `intervaloMs` só com o app na frente.
 * Em segundo plano o relógio para (CLAUDE.md §6.4); ao voltar, a tela recalcula tudo pela hora certa.
 */
export function useRelogio(intervaloMs = 1000, visivel = true, despertarEm?: number) {
  const [estado, setEstado] = useState(() => ({ agora: Date.now(), ativo: AppState.currentState === 'active' }));
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    let limite: ReturnType<typeof setTimeout> | undefined;
    const atualizar = () => setEstado({ agora: Date.now(), ativo: true });
    const ligar = () => {
      atualizar();
      if (visivel) id ??= setInterval(atualizar, intervaloMs);
      else if (despertarEm !== undefined && despertarEm > Date.now()) {
        limite = setTimeout(atualizar, despertarEm - Date.now());
      }
    };
    const desligar = () => {
      clearTimeout(limite);
      if (id) clearInterval(id);
      id = null;
    };
    if (AppState.currentState === 'active') ligar();
    const sub = AppState.addEventListener('change', (st) => {
      const ativo = st === 'active';
      desligar();
      if (ativo) ligar();
      else setEstado({ agora: Date.now(), ativo });
    });
    return () => {
      desligar();
      sub.remove();
    };
  }, [intervaloMs, visivel, despertarEm]);
  return estado;
}
