// The first cards are drawn with the web font already in place. A browser asks
// for a font only once text uses it, so without this the cards would be drawn
// in the fallback, then change height and move when the font arrives.
import layout from '../data/layout.json';

/** Asks for every declared face now. Resolves when they have loaded or failed, or after `waitMs` on a slow line. */
export async function webFonts(waitMs = layout.fontWaitMs): Promise<void> {
  const loads: Promise<unknown>[] = [];
  document.fonts.forEach((face) => loads.push(face.load()));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((done) => {
    timer = setTimeout(done, waitMs);
  });
  await Promise.race([Promise.allSettled(loads), limit]);
  clearTimeout(timer);
}
