import { readFileSync, writeFileSync } from 'node:fs';

const pacote = new URL('../node_modules/@shopify/react-native-skia/', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('package.json', pacote), 'utf8'));
if (version !== '2.14.0') {
  throw new Error(`Revise a liberação dos recursos dos voos para o Skia ${version}.`);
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

function inserirAntes(caminho, ajustes) {
  const arquivo = new URL(caminho, pacote);
  const original = readFileSync(arquivo, 'utf8');
  const fimDeLinha = original.includes('\r\n') ? '\r\n' : '\n';
  const corrigido = ajustes.reduce((texto, [linhasDaAncora, linhas]) => {
    const ancora = linhasDaAncora.replaceAll('\n', fimDeLinha);
    const trecho = [linhas].flat().join(fimDeLinha);
    if (texto.includes(trecho)) return texto;
    if (texto.split(ancora).length !== 2) {
      throw new Error(`Não foi possível aplicar a liberação de recursos a ${caminho}.`);
    }
    return texto.replace(ancora, [trecho, ancora].join(fimDeLinha));
  }, original);
  if (corrigido !== original) writeFileSync(arquivo, corrigido);
}

inserirAntes('cpp/api/JsiSkApi.h', [
  ['#include "JsiSkPaint.h"', '#include "include/core/SkGraphics.h"'],
  ['  size_t getMemoryPressure() override { return 8192; }', [
    '  JSI_HOST_FUNCTION(purgeRasterResourceCache) {',
    '    SkGraphics::PurgeResourceCache();',
    '    return jsi::Value::undefined();',
    '  }',
  ]],
  ['    installHostMethod(runtime, prototype, "Paint", &JsiSkApi::Paint);',
    '    installHostMethod(runtime, prototype, "purgeRasterResourceCache", &JsiSkApi::purgeRasterResourceCache);'],
  ['  size_t getMemoryPressure() override { return 8192; }', [
    '  JSI_HOST_FUNCTION(purgeGpuResourceCache) {',
    '    getContext()->purgeGpuResourceCache();',
    '    return jsi::Value::undefined();',
    '  }',
  ]],
  ['    installHostMethod(runtime, prototype, "Paint", &JsiSkApi::Paint);',
    '    installHostMethod(runtime, prototype, "purgeGpuResourceCache", &JsiSkApi::purgeGpuResourceCache);'],
]);

inserirAntes('cpp/rnskia/RNSkPlatformContext.h', [
  ['  virtual void runOnMainThread(std::function<void()> func) = 0;',
    '  virtual void purgeGpuResourceCache() {}'],
]);

inserirAntes('cpp/api/JsiSkImage.h', [
  ['  JSI_HOST_FUNCTION(encodeToBytes) {', [
    '  JSI_HOST_FUNCTION(resetExternalMemoryPressure) {',
    '    thisValue.asObject(runtime).setExternalMemoryPressure(runtime, kMinMemoryPressure);',
    '    return jsi::Value::undefined();',
    '  }',
    '',
  ]],
  ['    installCommon(runtime, prototype);',
    '    installHostMethod(runtime, prototype, "resetExternalMemoryPressure", &JsiSkImage::resetExternalMemoryPressure);'],
]);

inserirAntes('android/cpp/rnskia-android/RNSkAndroidPlatformContext.h', [
  ['  GrDirectContext *getDirectContext() override {', [
    '  void purgeGpuResourceCache() override {',
    '    runOnMainThread([] { OpenGLContext::purgeUnusedResources(); });',
    '  }',
  ]],
]);

inserirAntes('android/cpp/rnskia-android/OpenGLContext.h', [
  ['  sk_sp<SkSurface> MakeOffscreen(int width, int height,', [
    '  static void purgeUnusedResources() {',
    '    auto *owner = _initializedContext;',
    '    if (owner == nullptr) return;',
    '',
    '    // The flight surface can already be gone. Bind the context to its pbuffer',
    '    // and restore the EGL binding used by any other view on this thread.',
    '    const auto display = eglGetCurrentDisplay();',
    '    const auto draw = eglGetCurrentSurface(EGL_DRAW);',
    '    const auto read = eglGetCurrentSurface(EGL_READ);',
    '    const auto context = eglGetCurrentContext();',
    '    if (!owner->_glContext->makeCurrent(owner->_glSurface.get())) return;',
    '',
    '    owner->_directContext->purgeUnlockedResources(GrPurgeResourceOptions::kAllResources);',
    '    glFlush();',
    '    if (display == EGL_NO_DISPLAY) {',
    '      owner->_glContext->clearCurrent();',
    '    } else {',
    '      eglMakeCurrent(display, draw, read, context);',
    '    }',
    '  }',
    '',
  ]],
  ['  OpenGLContext() {', '  inline static thread_local OpenGLContext *_initializedContext = nullptr;'],
  ['    if (_directContext == nullptr) {\n      RNSkLogger::logToConsole("GrDirectContexts::MakeGL failed");',
    '    _initializedContext = _directContext == nullptr ? nullptr : this;'],
]);
