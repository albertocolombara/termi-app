import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { FolhaAlterarMeta } from '../FolhaAlterarMeta';

jest.mock('@/ds', () => {
  const { Text, View } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('@/ds/tokens'), Text, haptic: { selecao: jest.fn() },
    BottomSheet: ({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer: ReactNode }) =>
      <View><Text>{title}</Text><Text>{subtitle}</Text>{children}{footer}</View>,
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => <Text onPress={onPress}>{label}</Text>,
  };
});

it('avisa antes de salvar e confirma qual meta vale hoje e qual começa amanhã', async () => {
  const salvar = jest.fn().mockReturnValue(true);
  const fechar = jest.fn();
  await render(<FolhaAlterarMeta visivel metaAtual={2} manterHoje={2} podeSalvar onSalvar={salvar} onFechar={fechar} />);
  expect(screen.getByText(/Você já registrou foco hoje/)).toBeTruthy();
  await fireEvent.press(screen.getByText('1 h'));
  await fireEvent.press(screen.getByText('Salvar para amanhã'));
  expect(salvar).toHaveBeenCalledWith(1);
  expect(screen.getByText('Hoje sua meta continua em 2h. A partir de amanhã, sua meta será de 1h por dia.')).toBeTruthy();
  expect(fechar).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Fechar'));
  expect(fechar).toHaveBeenCalledTimes(1);
});

it('confirma a mudança imediata apenas após salvar com sucesso', async () => {
  const salvar = jest.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  await render(<FolhaAlterarMeta visivel metaAtual={2} podeSalvar onSalvar={salvar} onFechar={jest.fn()} />);
  await fireEvent.press(screen.getByText('4 h'));
  await fireEvent.press(screen.getByText('Salvar meta'));
  expect(screen.queryByText('Meta atualizada')).toBeNull();
  await fireEvent.press(screen.getByText('Salvar meta'));
  expect(screen.getByText('Sua meta é de 4h por dia a partir de hoje.')).toBeTruthy();
});
