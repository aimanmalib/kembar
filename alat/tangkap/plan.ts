// Capture plan for OUR clone only (clean room, ADR 0002). Every URL is checked against the
// host allowlist in config.json before any browser is opened; a URL anywhere
// else is refused. Per-item routes and state steps live in config.json
// ("items": { "V02": { "path": "/", "states": { "open": [{ "klik": "…" }] } } }).

import type { ParityConfig, ParityDoc } from '../pariti/schema.ts';
import { statesOf } from '../pariti/schema.ts';

export type Step = { klik: string } | { tekan: string } | { tunggu: string };

export interface ItemRoute {
  path?: string;
  states?: Record<string, Step[]>;
}

export interface CaptureConfig {
  allowedHosts: string[];
  /** Our other live projects, shown on the proof slide only (ADR 0053). */
  proofHosts: string[];
  allowedProtocols: string[];
  defaultBase: string;
  outDir: string;
  browsers: Record<string, { engine: 'chromium' | 'webkit'; device?: string }>;
  settleMs: number;
  items: Record<string, ItemRoute>;
}

export interface Shot {
  id: string;
  viewport: string;
  state: string;
  url: string;
  steps: Step[];
  file: string;
  /** Why this shot cannot be taken yet (state has no steps configured). */
  skip?: string;
}

/** Throws unless the URL is on an allowed host and protocol. Returns the parsed URL. */
export function assertAllowed(raw: string, config: CaptureConfig): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`tangkap: not a URL: ${raw}`);
  }
  if (!config.allowedProtocols.includes(url.protocol)) {
    throw new Error(`tangkap: protocol ${url.protocol} refused (our clone only)`);
  }
  if (!config.allowedHosts.includes(url.hostname)) {
    throw new Error(`tangkap: host ${url.hostname} refused — only our own clone may be captured`);
  }
  return url;
}

/** Joins base + path and re-checks the result, so a path cannot point at another host. */
export function shotUrl(base: string, path: string, config: CaptureConfig): string {
  const root = assertAllowed(base, config);
  const url = assertAllowed(new URL(path, root).href, config);
  if (url.host !== root.host) throw new Error(`tangkap: path ${path} leaves ${root.host}`);
  return url.href;
}

export function planShots(doc: ParityDoc, parity: ParityConfig, config: CaptureConfig, base: string): Shot[] {
  assertAllowed(base, config);
  const shots: Shot[] = [];
  for (const item of doc.item) {
    const route = config.items[item.id] ?? {};
    const url = shotUrl(base, route.path ?? '/', config);
    for (const viewport of item.viewport) {
      for (const state of statesOf(item, parity)) {
        const steps = route.states?.[state];
        const shot: Shot = { id: item.id, viewport, state, url, steps: steps ?? [], file: `${item.id}-${viewport}-${state}.png` };
        if (!steps && state !== parity.defaultState) shot.skip = `no steps configured for state "${state}"`;
        shots.push(shot);
      }
    }
  }
  return shots;
}

/** The deployed site: the one host on the allowlist that is not this machine. */
export function siteBase(capture: CaptureConfig): string {
  const [host, ...more] = capture.allowedHosts.filter((h) => h !== 'localhost' && h !== '127.0.0.1');
  if (!host || more.length > 0) throw new Error('pictures: the allowlist must name one deployed site');
  return `https://${host}`;
}
