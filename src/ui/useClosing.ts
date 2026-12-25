// M01 close: shrink the dialog back into its origin, then unmount it. Calling
// close again while it runs does nothing, so Escape plus a click cannot close
// twice. The owner saves before calling, so data never waits on the animation.
import { useRef } from 'react';
import { flip, type Box } from './motion.ts';

export function useClosing(origin: () => Box | null, onClose: () => void) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const el = dialogRef.current;
    const anim = el ? flip(el, origin(), 'close') : null;
    if (!anim) return onClose();
    // The page stays inert while the dialog shrinks; it must not take input.
    el?.setAttribute('inert', '');
    // A browser that draws no frames never finishes the animation; the dialog must still close.
    const late = new Promise((done) => setTimeout(done, Number(anim.effect?.getComputedTiming().endTime ?? 0) + 100));
    Promise.race([anim.finished, late]).then(onClose, onClose);
  };
  return { dialogRef, close };
}

/** The on-screen box of the card for note `id`, or null when it is not shown. */
export function cardBox(id: string): () => DOMRect | null {
  return () => document.querySelector(`[data-testid="note-card"][data-note-id="${CSS.escape(id)}"]`)?.getBoundingClientRect() ?? null;
}
