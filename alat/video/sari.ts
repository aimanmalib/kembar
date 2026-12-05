// Caption files from the timeline: SubRip (.srt) for burning in, WebVTT for
// browsers, and draft skrip/filem JSON in the shape `pakej video` reads
// (baris[{id, sari}] and suara[{id, mula}]).

import type { TimedScene } from './plan.ts';

function stamp(seconds: number, sep: ',' | '.'): string {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}${sep}${pad(ms % 1000, 3)}`;
}

export function toSrt(scenes: TimedScene[]): string {
  return scenes
    .map((s, i) => `${i + 1}\n${stamp(s.start, ',')} --> ${stamp(s.end, ',')}\n${s.sari}\n`)
    .join('\n');
}

export function toVtt(scenes: TimedScene[]): string {
  return `WEBVTT\n\n${scenes.map((s) => `${s.id}\n${stamp(s.start, '.')} --> ${stamp(s.end, '.')}\n${s.sari}\n`).join('\n')}`;
}

export function toPakejDraft(scenes: TimedScene[]): { skrip: object; filem: object } {
  const total = scenes.length === 0 ? 0 : scenes[scenes.length - 1]!.end;
  return {
    skrip: { _nota: 'Draft from alat/video (captions only); review before pakej video suara.', baris: scenes.map((s) => ({ id: s.id, sari: s.sari })) },
    filem: { tempoh: total, suara: scenes.map((s) => ({ id: s.id, mula: s.start })) },
  };
}
