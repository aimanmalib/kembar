// "Show the parts": a line around each main component on the page, with its
// name, its file and the state it reads (src/data/parts.json). A component
// marks its element with data-part. The layer is only a drawing: hidden from
// screen readers, and clicks go through it to the app.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import data from '../data/parts.json';
import { isTyping } from '../keys/match.ts';
import { labelHeight } from '../label/labelHeight.ts';
import { partsStore } from './partsStore.ts';
import { clip, placeLabels, type Box, type Size } from './place.ts';
import styles from './PartsOverlay.module.css';

type Mark = { name: string; box: Box; full: boolean };
type Seen = { marks: Mark[]; front: Element | null };

/** All that decides where the names go, as one string. */
const inputs = (marks: Mark[], clear: Box[], sizes: Size[], area: Box) => JSON.stringify([marks, clear, sizes, area]);

const known = new Map(data.parts.map((p) => [p.name, p]));
const states: Record<string, { color: string; label: string }> = data.states;
const { minPx, linePx: LINE } = data.overlay;

/** What covers the page: an open dialog, menu or panel. */
const FRONT = 'dialog[open], [data-radix-popper-content-wrapper]';
/** The phone drawer: it dims the notes and leaves the header in use. */
const DRAWER = '[data-part="Drawer"][data-over]';
/** Things Escape closes or cancels first. */
const BUSY = `${FRONT}, ${DRAWER}, [data-part="Composer"][data-open="true"], [data-part="SelectionBar"], [data-dragging]`;
/** Never covered by a name: the event label, the two controls that turn this off, and what
    says where you are (data-keep-clear: the menu button, the logo, the drawer's items and the title of /about). */
const LABEL = '[data-part="LabelBar"]';
const CLEAR = `${LABEL}, [data-testid="parts-toggle"], [data-part="SettingsMenu"], [data-keep-clear]`;

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
};

/** Rounded up: a label half a pixel taller than its place would leave the window. */
const sizeOf = (el: Element | undefined) => {
  const r = el?.getBoundingClientRect();
  return { w: Math.ceil(r?.width ?? 0), h: Math.ceil(r?.height ?? 0) };
};

/** What no name may cover now. Behind a dialog only the event label counts. */
const clearBoxes = (front: Element | null): Box[] =>
  [...document.querySelectorAll(front ? LABEL : CLEAR)].map(boxOf).filter((b) => b.w > 0);

const namesIn = (layer: HTMLElement | null) => [...(layer?.querySelectorAll<HTMLElement>('[data-part-name]') ?? [])];

const windowBox = (): Box => ({ x: 0, y: 0, w: document.documentElement.clientWidth, h: window.innerHeight });

const inside = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

/** The parts that can be seen now; only the first of a kind gets its full label. */
function look(): Seen {
  const front = [...document.querySelectorAll(FRONT)].at(-1) ?? null;
  const screen = windowBox();
  const frontBox = front && clip(boxOf(front), screen, 0);
  // The page scrolls between the header and the event label, and the selection bar covers the header.
  const top = boxOf(document.querySelector('[data-part="Header"]') ?? document.body);
  const under = { ...screen, y: top.y + top.h, h: screen.h - top.y - top.h - labelHeight() };
  const main = document.getElementById('app');
  const dimmed = document.querySelector(DRAWER) !== null;
  const bar = front ? null : document.querySelector('[data-part="SelectionBar"]');
  const barBox = bar && boxOf(bar);
  const named = new Set<string>();
  const marks: Mark[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('[data-part]')) {
    const name = el.dataset.part ?? '';
    if (!known.has(name) || (front && el !== front && !front.contains(el))) continue;
    if (!front && dimmed && main?.contains(el)) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    const box = clip(boxOf(el), front ? (frontBox ?? screen) : main?.contains(el) ? under : screen, minPx);
    if (!box || (barBox && el !== bar && inside(box, barBox))) continue;
    marks.push({ name, box, full: !named.has(name) });
    named.add(name);
  }
  return { marks, front };
}

/** Everything but the inside of the event label, so that no line runs through its words. */
function aroundLabel(): string | undefined {
  const bar = document.querySelector(LABEL);
  if (!bar) return undefined;
  const { x, y, w, h } = boxOf(bar);
  const all = windowBox();
  return `path(evenodd, "M0 0H${all.w}V${all.h}H0Z M${x + LINE} ${y + LINE}h${w - 2 * LINE}v${h - 2 * LINE}h${2 * LINE - w}Z")`;
}

export function PartsOverlay() {
  return useStore(partsStore, (s) => s.on) ? <Layer /> : null;
}

function Layer() {
  const layer = useRef<HTMLDivElement>(null);
  /** What the names on the page were placed with. */
  const placed = useRef('');
  const [{ marks, front }, setSeen] = useState<Seen>(look);

  // Anything may move the page (scrolling, a drag, a card growing), so look again on each frame.
  // The words on the page and the names can change size while every part keeps its box (a font that arrives late).
  // Compared with what the names were placed with, not with the last frame: the page may move between a frame and
  // the drawing that follows it, and a name would then stay on a word for good.
  useEffect(() => {
    let before: Element | null = null;
    let frame = requestAnimationFrame(function next() {
      const seen = look();
      const now = inputs(seen.marks, clearBoxes(seen.front), namesIn(layer.current).map(sizeOf), windowBox());
      if (now !== placed.current || seen.front !== before) setSeen(seen);
      before = seen.front;
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // An open dialog is in the browser's top layer. As a popover this can be there too, and showing
  // it again puts it above a dialog that opened later. Without popovers it stays under dialogs.
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el?.showPopover) return;
    el.showPopover();
    return () => {
      if (el.isConnected) el.hidePopover();
    };
  }, [front]);

  useLayoutEffect(() => {
    const names = namesIn(layer.current);
    const sizes = names.map(sizeOf);
    const area = windowBox();
    const clear = clearBoxes(front);
    placed.current = inputs(marks, clear, sizes, area);
    const parts = marks.map(({ box }, i) => ({ box, size: sizes[i] ?? sizeOf(undefined) }));
    placeLabels(parts, area, clear, data.overlay).forEach((at, i) => {
      const el = names[i];
      if (!el) return;
      el.style.visibility = at ? 'visible' : 'hidden';
      if (at) el.style.transform = `translate(${at.x}px, ${at.y}px)`;
    });
  }, [marks, front]);

  useEffect(() => {
    // Capture: what Escape is about to close is still open here, and keeps the key.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || isTyping(e.target) || document.querySelector(BUSY)) return;
      partsStore.getState().set(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <div ref={layer} popover="manual" className={styles.layer} aria-hidden="true" data-testid="parts">
      <div className={styles.lines} style={{ clipPath: aroundLabel() }}>
        {marks.map(({ name, box }, i) => (
          <div
            key={i}
            className={styles.line}
            style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h, borderWidth: LINE }}
            data-line={name}
          />
        ))}
      </div>
      {marks.map(({ name, full }, i) => (
        <div key={i} className={styles.label} data-part-name={name}>
          <span className={styles.name}>{name}</span>
          {full && (
            <>
              <span className={styles.file}>{known.get(name)?.file}</span>
              <span className={styles.states}>
                {known.get(name)?.state.map((s) => (
                  <span key={s} className={styles.state} data-state={s} style={{ background: `var(--k-note-${states[s]?.color})` }}>
                    {states[s]?.label}
                  </span>
                ))}
              </span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
