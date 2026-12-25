// Records every animation as it starts, inside the page. A list read from the
// test runner arrives one round trip later, and on a busy machine a 250 ms
// animation is over by then; what is recorded here does not depend on speed.
import type { Page } from '@playwright/test';

export type Motion = {
  /** data-testid of the animated element, or its tag name. */
  target: string;
  noteId: string | null;
  /** Animated CSS properties (keyframe properties or the transitioned one). */
  props: string[];
  /** @keyframes name, transitioned property, or 'waapi'. */
  name: string;
};

type Recorder = { log: Motion[] };
type RecorderWindow = Window & { __motion?: Recorder };

/** Starts recording, or empties the record of a page that already records. */
export async function recordMotion(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as RecorderWindow;
    if (w.__motion) {
      w.__motion.log = [];
      return;
    }
    const recorder: Recorder = { log: [] };
    w.__motion = recorder;

    const add = (el: Element, name: string, props: string[]) => {
      const target = el.getAttribute('data-testid') ?? el.tagName.toLowerCase();
      const entry: Motion = { target, noteId: el.getAttribute('data-note-id'), props, name };
      recorder.log.push(entry);
      return entry;
    };
    const propsOf = (frames: Iterable<object>) => {
      const meta = ['offset', 'easing', 'composite', 'computedOffset'];
      return [...new Set([...frames].flatMap((f) => Object.keys(f)))].filter((k) => !meta.includes(k));
    };

    // Web Animations: recorded in the call itself; one that is cancelled did not play.
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      const effect = animation.effect as KeyframeEffect;
      if (Number(effect.getComputedTiming().duration) > 0) {
        const entry = add(this, 'waapi', propsOf(effect.getKeyframes()));
        animation.addEventListener('cancel', () => {
          recorder.log = recorder.log.filter((m) => m !== entry);
        });
      }
      return animation;
    };

    // CSS animations: the start event is sent even when the first frame drawn is
    // already past the end, and also for a duration of 0, which moves nothing.
    const keyframes = (name: string) => {
      for (const sheet of document.styleSheets)
        for (const rule of sheet.cssRules) if (rule instanceof CSSKeyframesRule && rule.name === name) return rule;
      return null;
    };
    document.addEventListener(
      'animationstart',
      (e) => {
        const el = e.target as Element;
        const style = getComputedStyle(el);
        const durations = style.animationDuration.split(',').map(parseFloat);
        const at = style.animationName.split(',').findIndex((n) => n.trim() === e.animationName);
        if (at >= 0 && durations[at % durations.length] === 0) return;
        const frames = [...(keyframes(e.animationName)?.cssRules ?? [])] as CSSKeyframeRule[];
        add(el, e.animationName, [...new Set(frames.flatMap((f) => [...f.style]))]);
      },
      true,
    );

    // CSS transitions: sent once per property that really changes over time.
    document.addEventListener('transitionrun', (e) => add(e.target as Element, e.propertyName, [e.propertyName]), true);
  });
}

/** What has started since recordMotion(). */
export const motions = (page: Page): Promise<Motion[]> => page.evaluate(() => (window as RecorderWindow).__motion?.log ?? []);
