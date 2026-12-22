// Turns a chosen file into bytes the store can keep. The browser decodes it
// (so a phone photo is upright), and a large one is redrawn at
// images.json maxEdgePx. Small files keep their own bytes. Throws when the
// file is not a picture of an accepted type or is too big.
import rules from '../data/images.json';
import { fitWithin, type Picture } from '../store/images.ts';

export async function readPicture(file: File): Promise<Picture> {
  if (!rules.types.includes(file.type) || file.size > rules.maxFileBytes) throw new Error('unsupported picture');
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const size = fitWithin(picture.width, picture.height, rules.maxEdgePx);
    if (size.width === picture.width && size.height === picture.height && file.size <= rules.keepBytes) {
      return { bytes: await file.arrayBuffer(), type: file.type, ...size };
    }
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.drawImage(picture, 0, 0, size.width, size.height);
    // JPEG has no transparency, so every other type becomes PNG.
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, rules.jpegQuality));
    if (!blob) throw new Error('could not redraw the picture');
    return { bytes: await blob.arrayBuffer(), type: blob.type, ...size };
  } finally {
    picture.close();
  }
}
