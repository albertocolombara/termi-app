import { File, Paths } from 'expo-file-system';
import { Skia, type SkCanvas, type SkImage } from '@shopify/react-native-skia';

import { caminhoNoAparelho, type Camada } from '@/domain/voos/blocosDaRota';

// Blocos da rota, baixados do R2 no embarque e durante o voo (data/blocos). Os pacotes do protótipo
// (Barcelona → Londres, 21 MB no APK) saíram em 25/11/2026: bloco ainda não baixado fica pendente e
// a janela mostra a base até ele chegar.

const decodificar = (bytes: Uint8Array) => {
  const data = Skia.Data.fromBytes(bytes);
  try {
    return Skia.Image.MakeImageFromEncoded(data);
  } finally {
    data.dispose();
  }
};

// A superfície ainda pertence ao chamador até obter o snapshot e descartá-la.
// Web e APKs de desenvolvimento anteriores à alteração nativa não expõem o método.
export function liberarCanvasDoMosaico(canvas: SkCanvas) {
  (canvas as SkCanvas & { releaseMosaicSurface?: () => void }).releaseMosaicSurface?.();
}

/**
 * Bloco baixado no embarque (data/blocos), em `cache/paisagem/{camada}/{linha}/{coluna}.webp`.
 * Arquivo vazio = oceano (404 no R2). `undefined` = ainda não baixado.
 */
async function blocoBaixado(key: string): Promise<SkImage | null | undefined> {
  const [camada, rc] = key.split('/');
  const [linha, coluna] = rc.split('_');
  const f = new File(Paths.cache, caminhoNoAparelho({ camada: camada as Camada, linha: Number(linha), coluna: Number(coluna) }));
  if (!f.exists) return undefined;
  if (f.size === 0) return null;
  try {
    return decodificar(await f.bytes());
  } catch {
    return null;
  }
}

/** Arquivo do bloco já existe no aparelho (baixado, ou vazio = oceano)? Sem decodificar. */
function existe(key: string) {
  const [camada, rc] = key.split('/');
  const [linha, coluna] = rc.split('_');
  return new File(Paths.cache, caminhoNoAparelho({ camada: camada as Camada, linha: Number(linha), coluna: Number(coluna) })).exists;
}

/**
 * Libera agora a memória nativa de uma imagem do Skia. Sem isso, cada mosaico (16 MB no nível 10)
 * só saía da memória quando o coletor do JavaScript rodasse, e ele não vê esse tamanho: a memória
 * do app subiu de 1,2 GB para 1,9 GB em 15 min de voo (Alberto, 01/12/2026).
 */
export function liberar(im: SkImage | null | undefined) {
  try {
    im?.dispose();
  } catch {
    // já liberada
  }
}

export const ATRASO_LIBERACAO_DE_IMAGEM_MS = 2000;

/** Libera a imagem anterior um pouco depois de a nova entrar, quando a tela já não a desenha. */
export function liberarDepois(im: SkImage | null | undefined, ms = ATRASO_LIBERACAO_DE_IMAGEM_MS) {
  if (im) setTimeout(() => liberar(im), ms);
}

/** Ainda não baixado: o atlas tenta de novo daqui a pouco. */
const PENDENTE = Symbol('pendente');

async function tile(key: string): Promise<SkImage | null | typeof PENDENTE> {
  const baixado = await blocoBaixado(key);
  return baixado === undefined ? PENDENTE : baixado;
}

export type AtlasState = { image: SkImage | null; b: [number, number, number] };

const N = 4;

/**
 * Monta um mosaico 4×4 de blocos em volta do avião, como no protótipo web.
 * Só remonta quando o avião muda de bloco.
 */
export function makeAtlas(
  dir: 'w10' | 'w8' | 'l9',
  z: number,
  px: number,
  onChange: (s: AtlasState) => void,
) {
  const cell = px / N;
  const deg = 288 / 2 ** z;
  const cache = new Map<string, Promise<SkImage | null | typeof PENDENTE>>();
  let key = '';
  let pending = 0;
  // Bloco que ainda não tinha baixado ficava vazio até o avião sair dele: a janela mostrava só o
  // nível 8, borrado (build-40, logo depois de instalar). Agora o mosaico é refeito a cada 5 s
  // enquanto faltar algum.
  let tentarDeNovoEm = 0;
  let faltandoAgora: string[] = [];
  let atual: SkImage | null = null;
  let encerrado = false;
  const img = (r: number, c: number) => {
    const k = `${dir}/${r}_${c}`;
    if (!cache.has(k)) cache.set(k, tile(k));
    return cache.get(k)!;
  };
  return {
    update(la: number, lo: number) {
      if (encerrado) return;
      const r0 = Math.floor((90 - la) / deg) - (N >> 1);
      const c0 = Math.floor((lo + 180) / deg) - (N >> 1);
      const k = `${r0}/${c0}`;
      if (k === key && !(tentarDeNovoEm && Date.now() >= tentarDeNovoEm)) return;
      // Mesmo mosaico, só tentando de novo: remonta apenas se algum bloco que faltava chegou.
      // Antes remontava a cada 5 s para sempre quando um bloco não baixava (falha de rede), e cada
      // vez criava um mosaico novo de 16 MB.
      if (k === key && !faltandoAgora.some(existe)) {
        tentarDeNovoEm = Date.now() + 5000;
        return;
      }
      tentarDeNovoEm = 0;
      key = k;
      const my = ++pending;
      // Se algo falhar (bloco ilegível, sem memória para a superfície), esquece a chave para
      // tentar de novo na próxima posição. Antes ficava presa e a janela não carregava (20/11/2026).
      const falhou = () => {
        if (my === pending) key = '';
      };
      const chaves = [...Array(N * N)].map((_, i) => [r0 + Math.floor(i / N), c0 + (i % N)] as const);
      Promise.all(chaves.map(([r, c]) => img(r, c))).then((ims) => {
        if (encerrado || my !== pending) {
          if (encerrado) ims.forEach((im) => (im && im !== PENDENTE ? liberar(im) : undefined));
          return;
        }
        // Guarda só os blocos do mosaico atual: o cache não cresce durante voos longos.
        const atuais = new Set(chaves.map(([r, c]) => `${dir}/${r}_${c}`));
        for (const [k2, p] of cache) {
          if (atuais.has(k2)) continue;
          cache.delete(k2);
          p.then((im) => (im && im !== PENDENTE ? liberar(im) : undefined), () => {});
        }
        const faltando = chaves.filter((_, i) => ims[i] === PENDENTE);
        for (const [r, c] of faltando) cache.delete(`${dir}/${r}_${c}`);
        faltandoAgora = faltando.map(([r, c]) => `${dir}/${r}_${c}`);
        tentarDeNovoEm = faltando.length ? Date.now() + 5000 : 0;
        const surface = Skia.Surface.Make(px, px);
        if (!surface) return falhou();
        const canvas = surface.getCanvas();
        const paint = Skia.Paint();
        let imagem: SkImage;
        try {
          try {
            canvas.clear(Skia.Color('transparent'));
            ims.forEach((im, i) => {
              if (!im || im === PENDENTE) return;
              const dst = Skia.XYWHRect((i % N) * cell, Math.floor(i / N) * cell, cell, cell);
              canvas.drawImageRect(im, Skia.XYWHRect(0, 0, im.width(), im.height()), dst, paint);
            });
            surface.flush();
          } finally {
            liberarCanvasDoMosaico(canvas);
            paint.dispose();
          }
          const snap = surface.makeImageSnapshot();
          imagem = snap.makeNonTextureImage() ?? snap;
          if (imagem !== snap) liberar(snap);
        } finally {
          surface.dispose();
        }
        liberarDepois(atual);
        atual = imagem;
        onChange({ image: imagem, b: [c0 * deg - 180, 90 - r0 * deg, N * deg] });
      }, falhou);
    },
    dispose() {
      encerrado = true;
      pending++;
      for (const p of cache.values()) {
        p.then((im) => (im && im !== PENDENTE ? liberar(im) : undefined), () => {});
      }
      cache.clear();
      liberarDepois(atual);
      atual = null;
    },
  };
}
