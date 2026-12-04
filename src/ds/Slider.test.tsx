import { useState } from 'react';
import { AccessibilityInfo, Platform, UIManager } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { Slider } from './controls';

jest.mock('react-native-reanimated', () => ({ cubicBezier: jest.fn() }));
jest.mock('./motion', () => ({}));
jest.mock('@react-native-community/slider', () => jest.requireActual('react-native').View);

function Volume({ inicial }: { inicial: number }) {
  const [valor, mudar] = useState(inicial);
  return <Slider label="Volume" value={valor} onChange={mudar} />;
}

it.each([
  [0.56, 'Aumentar Volume', '61%'],
  [0.56, 'Diminuir Volume', '51%'],
  [0.98, 'Aumentar Volume', '100%'],
  [0.02, 'Diminuir Volume', '0%'],
] as const)('ajusta a partir de %s com o botão %s', async (inicial, nome, resultado) => {
  await render(<Volume inicial={inicial} />);
  await fireEvent.press(screen.getByRole('button', { name: nome }));
  expect(screen.getByRole('adjustable').props.accessibilityValue.now).toBe(parseInt(resultado, 10));
  const botao = screen.getByRole('button', { name: nome });
  expect(botao.props.accessibilityValue.text).toBe(resultado);
  if (resultado === '0%' || resultado === '100%') expect(botao).toBeDisabled();
});

it('aplica ao volume o valor recebido da barra nativa do Android', async () => {
  const plataforma = jest.replaceProperty(Platform, 'OS', 'android');
  const leitor = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  const registro = jest.spyOn(UIManager, 'hasViewManagerConfig').mockImplementation((nome) => nome === 'RNCSlider');
  try {
    await render(<Volume inicial={0.71} />);
    await fireEvent(screen.getByLabelText('Volume'), 'valueChange', 76);
    expect(screen.getByRole('button', { name: 'Aumentar Volume' }).props.accessibilityValue.text).toBe('76%');
  } finally {
    registro.mockRestore();
    leitor.mockRestore();
    plataforma.restore();
  }
});

it('mantém o arraste horizontal no Android quando o TalkBack está desligado', async () => {
  const plataforma = jest.replaceProperty(Platform, 'OS', 'android');
  const leitor = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  try {
    await render(<Volume inicial={0.71} />);
    const barra = screen.getByRole('adjustable');
    await fireEvent(barra, 'layout', { nativeEvent: { layout: { width: 200 } } });
    await fireEvent(barra, 'responderMove', {
      nativeEvent: { locationX: 80 },
      touchHistory: {
        numberActiveTouches: 1,
        indexOfSingleActiveTouch: 0,
        mostRecentTimeStamp: 1,
        touchBank: [{ touchActive: true, currentPageX: 80, currentPageY: 0, currentTimeStamp: 1 }],
      },
    });
    expect(barra.props.accessibilityValue.now).toBe(40);
    expect(screen.queryByRole('button')).toBeNull();
  } finally {
    leitor.mockRestore();
    plataforma.restore();
  }
});
