import { readFileSync, writeFileSync } from 'node:fs';

const pacote = new URL('../node_modules/@shopify/react-native-skia/', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('package.json', pacote), 'utf8'));
if (version !== '2.14.0') {
  throw new Error(`Revise a liberação das superfícies dos mosaicos para o Skia ${version}.`);
}

const arquivo = new URL('cpp/api/JsiSkCanvas.h', pacote);
const original = readFileSync(arquivo, 'utf8');
const ancora = '    installMethod(runtime, prototype, "drawPaint", &JsiSkCanvas::drawPaint);';
const registro = '    installMethod(runtime, prototype, "releaseMosaicSurface", &JsiSkCanvas::releaseMosaicSurface);';
const metodo = '  void releaseMosaicSurface() { _surface.reset(); }';

if (!original.includes(registro) || !original.includes(metodo)) {
  if (original.includes(registro) || original.includes(metodo) || original.split(ancora).length !== 2) {
    throw new Error('Não foi possível aplicar a liberação de superfícies ao JsiSkCanvas.');
  }

  const prototipo = '  static void definePrototype(jsi::Runtime &runtime, jsi::Object &prototype) {';
  if (original.split(prototipo).length !== 2) {
    throw new Error('O protótipo nativo do JsiSkCanvas mudou.');
  }
  const fimDeLinha = original.includes('\r\n') ? '\r\n' : '\n';
  const corrigido = original
    .replace(prototipo, [metodo, '', prototipo].join(fimDeLinha))
    .replace(ancora, [registro, ancora].join(fimDeLinha));
  writeFileSync(arquivo, corrigido);
}
