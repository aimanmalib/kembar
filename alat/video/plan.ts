// Recording plan for the 55–60 s walkthrough of OUR clone (PRD K17): desktop
// scenes first, then the 390 px phase. Scenes, captions and timings live in
// config.json; every scene URL goes through the capture allowlist (K6).

import { shotUrl } from '../tangkap/plan.ts';
import type { CaptureConfig, Step } from '../tangkap/plan.ts';

export interface PhaseConfig {
  engine: 'chromium' | 'webkit';
  device?: string;
  viewport: { width: number; height: number };
  deviceScaleFactor?: number;
}

export interface Scene {
  id: string;
  phase: string;
  path: string;
  seconds: number;
  /** On-screen caption, English (K17). */
  sari: string;
  steps: Step[];
}

export interface VideoConfig {
  outDir: string;
  durationMin: number;
  durationMax: number;
  phases: Record<string, PhaseConfig>;
  scenes: Scene[];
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
