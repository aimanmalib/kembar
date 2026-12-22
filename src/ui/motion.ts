// Motion helpers (M01, M10). Durations and easings live in tokens.css; this
// module reads them so the Web Animations code and the CSS share one source.
// Reduced motion: spatial movement is replaced by a short cross-fade.

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** A duration token such as --k-dur-open in milliseconds (0 when missing). */
export function durationMs(name: string): number {
  const v = token(name);
  const n = Number.parseFloat(v);
  if (!Number.isFinite(n)) return 0;
  return v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n;
}

/** An easing token such as --k-ease-out, or 'ease' when missing. */
export function easing(name: string): string {
  return token(name) || 'ease';
}

export type Box = { left: number; top: number; width: number; height: number };

/** The transform that maps `to` onto `from` (FLIP "invert" step). */
export function invert(from: Box, to: Box): string {
  const sx = to.width ? from.width / to.width : 1;
  const sy = to.height ? from.height / to.height : 1;
  const dx = from.left - to.left;
  const dy = from.top - to.top;
  return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
}

/**
 * M01: grow `el` out of `origin` (open) or back into it (close). Under reduced
 * motion, or when the origin is gone or off screen, it cross-fades instead.
 */
export function flip(el: HTMLElement, origin: Box | null, dir: 'open' | 'close'): Animation | null {
  if (typeof el.animate !== 'function') return null;
  const dur = durationMs(dir === 'open' ? '--k-dur-open' : '--k-dur-close');
  const ease = easing(dir === 'open' ? '--k-ease-out' : '--k-ease-in');
  const target = el.getBoundingClientRect();
  // An opened dialog must drop the animation when it ends: a held transform makes
  // it the containing block of the fixed popovers inside, and it would clip them.
  const fill = dir === 'open' ? 'backwards' : 'both';
  const visible = origin !== null && origin.width > 0 && origin.top < innerHeight && origin.top + origin.height > 0;
  if (reducedMotion() || dur === 0 || !visible) {
    const fade = durationMs('--k-dur-fade');
    const frames = [{ opacity: 0 }, { opacity: 1 }];
    return el.animate(dir === 'open' ? frames : frames.reverse(), { duration: fade, easing: 'linear', fill });
  }
  const from = { transform: invert(origin, target), opacity: 0.6, transformOrigin: 'top left' };
  const to = { transform: 'none', opacity: 1, transformOrigin: 'top left' };
  return el.animate(dir === 'open' ? [from, to] : [to, from], { duration: dur, easing: ease, fill });
}
