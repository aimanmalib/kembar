#!/usr/bin/env node
// Fills video/filem.json from its sources, so no time or number in the film is
// typed by hand: scene times from config.json, where each scene starts in the
// footage from marks.json, line lengths from the recorded voice, results from
// laporan/, note colours from src/styles/tokens.css.
// Usage: node alat/video/film.ts --marks laporan/video/marks.json --voice video/work/suara [--film video]

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { VideoConfig } from './plan.ts';

export interface Mark {
  id: string;
  file: string;
  start: number;
  seconds: number;
  /** When the recording stopped, on the same clock as `start`. Its first frame comes later than the clock's zero. */
  stopped?: number;
}

export interface FilmTimes {
  tempoh: number;
  suara: { id: string; mula: number }[];
  /** s_ start and d_ length of every phase and scene, m_ start inside the footage of every recorded phase. */
  teks: Record<string, string>;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export function filmTimes(config: VideoConfig, marks: Mark[], voice: Record<string, number>): FilmTimes {
  const teks: Record<string, string> = {};
  const suara: FilmTimes['suara'] = [];
  const phases = new Map<string, { start: number; seconds: number }>();
  let t = 0;
  for (const s of config.scenes) {
    const spoken = voice[s.id];
    if (spoken === undefined) throw new Error(`film: no recorded voice for ${s.id}`);
    if (config.voiceDelay + spoken > s.seconds) {
      throw new Error(`film: the voice of ${s.id} needs ${round(config.voiceDelay + spoken)} s, the scene has ${s.seconds} s`);
    }
    suara.push({ id: s.id, mula: round(t + config.voiceDelay) });
    teks[`s_${s.id}`] = String(round(t));
    teks[`d_${s.id}`] = String(s.seconds);
    const phase = phases.get(s.phase) ?? { start: t, seconds: 0 };
    if (config.phases[s.phase]?.engine !== 'none') {
      const mark = marks.find((m) => m.id === s.id);
      if (!mark) throw new Error(`film: ${s.id} is not in the recording`);
      teks[`m_${s.phase}`] ??= String(round(mark.start));
      // One clip plays through the phase, so the footage must keep the film's time.
      const drift = mark.start - Number(teks[`m_${s.phase}`]) - phase.seconds;
      if (Math.abs(drift) > config.maxDrift) throw new Error(`film: ${s.id} drifts ${round(drift)} s from the plan`);
    }
    phase.seconds += s.seconds;
    phases.set(s.phase, phase);
    t += s.seconds;
  }
  for (const [name, p] of phases) {
    teks[`s_${name}`] ??= String(round(p.start));
    teks[`d_${name}`] ??= String(round(p.seconds));
  }
  return { tempoh: round(t), suara, teks };
}

/** First (light theme) value of each note colour token. */
export function noteColours(css: string, names: string[]): Record<string, string> {
  return Object.fromEntries(
    names.map((n) => {
      const hex = css.match(new RegExp(`--k-note-${n}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];
      if (!hex) throw new Error(`film: no colour token for ${n}`);
      return [`c_${n}`, hex];
    }),
  );
}

function main(args: string[]): void {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const flag = (name: string, fallback?: string) => {
    const at = args.indexOf(name);
    const value = at === -1 ? fallback : args[at + 1];
    if (!value) throw new Error(`film: ${name} <path> is required`);
    return resolve(root, value);
  };
  const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
  const config = read(join(root, 'alat/video/config.json')) as VideoConfig;
  const voiceDir = flag('--voice');
  const voice = Object.fromEntries(
    config.scenes.map((s) => [
      s.id,
      Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(voiceDir, `${s.id}.mp3`)], { encoding: 'utf8' })),
    ]),
  );
  const times = filmTimes(config, read(flag('--marks')) as Mark[], voice);
  const gate = read(join(root, 'laporan/gerbang.json'));
  const parity = read(join(root, 'laporan/pariti.json'));
  const file = join(flag('--film', 'video'), 'filem.json');
  const film = read(file);
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        ...film,
        tempoh: times.tempoh,
        suara: times.suara,
        teks: {
          ...film.teks,
          ...times.teks,
          ...noteColours(readFileSync(join(root, 'src/styles/tokens.css'), 'utf8'), config.noteColours),
          n_tests: String(gate.e2e.passed),
          n_console: String(gate.e2e.console.errors + gate.e2e.console.warnings),
          n_axe: String(gate.e2e.axe.serious + gate.e2e.axe.critical),
          n_counted: `${parity.passed} of ${parity.counted}`,
        },
      },
      null,
      1,
    )}\n`,
  );
  console.log(`film: ${times.tempoh} s, ${times.suara.length} lines -> ${file}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
