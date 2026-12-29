import { Texture, TextureLoader } from 'three';

/** Images et toiles, dans la page comme dans un worker, où ni `<img>` ni `<canvas>` n'existent. */
const inPage = typeof document !== 'undefined';

export function blankCanvas(size: number): HTMLCanvasElement | OffscreenCanvas {
  if (!inPage) return new OffscreenCanvas(size, size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

export async function loadTexture(url: string): Promise<Texture> {
  if (inPage) return new TextureLoader().loadAsync(url);
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} : ${answer.status}`);
  // WebGL ne retourne pas une `ImageBitmap` à l'envoi, contrairement à une `<img>` : elle se décode déjà retournée.
  const texture = new Texture(await createImageBitmap(await answer.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}
