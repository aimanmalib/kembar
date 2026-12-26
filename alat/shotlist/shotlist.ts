// Turn a parity checklist into the owner's manual capture list.
// The owner captures the target by hand; this only names and orders the files.

import type { ParityConfig, ParityDoc } from '../pariti/schema.ts';
import { statesOf } from '../pariti/schema.ts';

export interface ShotlistConfig {
  prefix: string;
  categories: string[];
  recordingCategories: string[];
  imageExtension: string;
  recordingExtension: string;
  maxShots: number;
  telegramMaxChars: number;
  markdownOut: string;
}

export interface Shot {
  file: string;
  itemId: string;
  keterangan: string;
  viewport: string;
  viewportLabel: string;
  state: string;
  recording: boolean;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildShots(doc: ParityDoc, parity: ParityConfig, config: ShotlistConfig): Shot[] {
  const shots: Shot[] = [];
  for (const item of doc.item) {
    if (!config.categories.includes(item.kategori)) continue;
    const recording = config.recordingCategories.includes(item.kategori);
    const ext = recording ? config.recordingExtension : config.imageExtension;
    for (const viewport of item.viewport) {
      const vp = parity.viewports[viewport];
      const viewportLabel = vp ? `${vp.width}x${vp.height}` : viewport;
      for (const state of statesOf(item, parity)) {
        const parts = [config.prefix, item.id, slug(viewport)];
        if (state !== parity.defaultState) parts.push(slug(state));
        shots.push({
          file: `${parts.join('-')}.${ext}`,
          itemId: item.id,
          keterangan: item.keterangan,
          viewport,
          viewportLabel,
          state,
          recording,
        });
      }
    }
  }
  return shots;
}

function line(shot: Shot, index: number, defaultState: string): string {
  const state = shot.state === defaultState ? '' : `, ${shot.state}`;
  const kind = shot.recording ? 'record ≤ 20 s' : 'screenshot';
  return `${index + 1}. ${shot.file} — ${shot.keterangan} (${shot.viewportLabel}${state}; ${kind})`;
}

/** Plain-text messages for Telegram, each under the character limit. */
export function formatTelegram(shots: Shot[], config: ShotlistConfig, defaultState: string): string[] {
  const header =
    `Capture list: ${shots.length} files. Capture by hand only (no automation), ` +
    `then upload to the file drop with these exact names.`;
  const warning =
    shots.length > config.maxShots ? `Over the ${config.maxShots}-file budget: capture in order, stop at the budget.` : '';
  const messages: string[] = [];
  let current = [header, warning].filter(Boolean).join('\n');
  shots.forEach((shot, index) => {
    const next = line(shot, index, defaultState);
    if (current.length + 1 + next.length > config.telegramMaxChars) {
      messages.push(current);
      current = next;
    } else {
      current = `${current}\n${next}`;
    }
  });
  messages.push(current);
  return messages;
}

function cell(value: string): string {
  return value.replace(/\|/g, '\\|');
}

export function formatMarkdown(shots: Shot[], source: string, config: ShotlistConfig): string {
  const rows = shots.map(
    (s) =>
      `| \`${s.file}\` | ${s.itemId} | ${cell(s.keterangan)} | ${s.viewportLabel} | ${cell(s.state)} | ${s.recording ? 'recording' : 'screenshot'} |`,
  );
  const budget =
    shots.length > config.maxShots ? ` Over the ${config.maxShots}-file budget: capture in order and stop there.` : '';
  return [
    '# Capture list',
    '',
    `Generated from ${source}. ${shots.length} files.${budget} Manual capture only (clean room: no tool opens the target).`,
    '',
    '| File | Item | What | Viewport | State | Kind |',
    '|---|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}
