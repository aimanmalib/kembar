// Recording plan for the 55–60 s walkthrough of OUR clone (ADR 0022): desktop
// scenes first, then the 390 px phase. Scenes, captions and timings live in
// config.json; every scene URL goes through the capture allowlist, so the target is never filmed.

import { shotUrl } from '../tangkap/plan.ts';
import type { CaptureConfig, Step } from '../tangkap/plan.ts';

/** Capture steps plus the ones only a film needs: hover, typing, a pause, a drag (sideways, there and back, or onto a target), a reload. */
export type VideoStep =
  | Step
  | { arah: string }
  | { taip: string }
  | { jeda: number }
  | { seret: string; dx: number; balik?: true; ms?: number }
  | { seret: string; ke: string }
  | { muat: true };

export interface ActConfig {
  /** Delay between typed characters, ms. */
  typeMs: number;
  /** Points on the pointer's path to a target. */
  moveSteps: number;
  /** Time for one path, ms, the same on a fast and a slow machine; absent = as fast as the browser takes the points. */
  moveMs?: number;
  /** Pause at the end of a drag before the drop, ms. */
  dropMs: number;
  /** Colour of the touch dot on the phone. */
  touchColour: string;
  /** Draws each pressed key on the recording for this long, ms; absent = not drawn. */
  keyMs?: number;
}

/** Turns the recording into a looping GIF for the README. */
export interface GifConfig {
  /** Path from the repo root. */
  file: string;
  fps: number;
  width: number;
  colours: number;
  maxBytes: number;
}

/** Turns the recording into a silent film with a caption strip under the app. */
export interface FilmConfig {
  /** Path from the repo root. */
  file: string;
  fps: number;
  crf: number;
  width: number;
  height: number;
  /** Height of the caption strip; the recording fills the frame above it. */
  stripPx: number;
  fontPx: number;
  fontDir: string;
  paper: string;
  ink: string;
  line: string;
  /** The end card: name, then the scene's caption, then these addresses. */
  title: string;
  links: string[];
  maxBytes: number;
}

export interface PhaseConfig {
  /** 'none' = drawn in the film (a card), nothing to record. */
  engine: 'chromium' | 'webkit' | 'none';
  device?: string;
  viewport: { width: number; height: number };
  /** Video frame size; the viewport when absent. */
  size?: { width: number; height: number };
  deviceScaleFactor?: number;
}

export interface Scene {
  id: string;
  phase: string;
  path: string;
  seconds: number;
  /** On-screen caption, in English for the judges. */
  sari: string;
  /** Selector that must be on screen before the scene's time starts. */
  siap?: string;
  steps: VideoStep[];
}

export interface VideoConfig {
  act: ActConfig;
  outDir: string;
  durationMin: number;
  durationMax: number;
  /** Silence before each spoken line, s. */
  voiceDelay: number;
  /** Most the footage may slip from the plan, s. */
  maxDrift: number;
  /** Note colours the film borrows from the app's tokens. */
  noteColours: string[];
  phases: Record<string, PhaseConfig>;
  scenes: Scene[];
  gif?: GifConfig;
  film?: FilmConfig;
}

export interface TimedScene extends Scene {
  url: string;
  start: number;
  end: number;
}

/** Problems with the config; empty = recordable. */
export function validateVideo(config: VideoConfig): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const order = Object.keys(config.phases);
  let lastPhase = 0;
  for (const s of config.scenes) {
    if (ids.has(s.id)) errors.push(`scene ${s.id}: duplicate id`);
    ids.add(s.id);
    const at = order.indexOf(s.phase);
    if (at === -1) errors.push(`scene ${s.id}: unknown phase ${s.phase}`);
    else if (at < lastPhase) errors.push(`scene ${s.id}: phase ${s.phase} after ${order[lastPhase]} (desktop first, then mobile)`);
    else lastPhase = at;
    if (!(s.seconds > 0)) errors.push(`scene ${s.id}: seconds must be > 0`);
    if (s.sari.trim() === '') errors.push(`scene ${s.id}: empty caption`);
  }
  const total = config.scenes.reduce((sum, s) => sum + s.seconds, 0);
  if (total < config.durationMin || total > config.durationMax) {
    errors.push(`total ${total} s outside ${config.durationMin}–${config.durationMax} s`);
  }
  return errors;
}

/** Scenes with absolute start/end (seconds) and checked URLs. Throws on a foreign host. */
export function timeline(config: VideoConfig, base: string, capture: CaptureConfig): TimedScene[] {
  let t = 0;
  return config.scenes.map((s) => {
    const start = t;
    t += s.seconds;
    return { ...s, url: shotUrl(base, s.path, capture), start, end: t };
  });
}
