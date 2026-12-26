// Pairs every capture of OUR clone (laporan/kita/<ID>-<viewport>-<state>.png)
// with the owner's manual reference captures named by the parity item's
// bukti.rujukan IDs (D01, M03 …). A reference file matches an ID when its name
// without extension is the ID or ends in "-<ID>" (clone-keep-D01.png).

import type { ParityDoc } from '../pariti/schema.ts';
import type { MeasureConfig } from './measure.ts';

export interface SebelahConfig {
  oursDir: string;
  outDir: string;
  /** Where --ukur writes its numbers; tracked by git, unlike outDir. */
  numbersFile: string;
  /** Tracked folders that may be used as references because an open licence allows it (ADR 0049). */
  openLicenceReferences: string[];
  measure: MeasureConfig;
  imageExtensions: string[];
  referenceViewportByPrefix: Record<string, string>;
  gridPx: number;
  defaultOpacity: number;
  title: string;
  colors: Record<string, string>;
}

export interface Pair {
  id: string;
  viewport: string;
  state: string;
  keterangan: string;
  ours: string;
  /** Reference file names, best match first; empty = nothing to compare yet. */
  references: string[];
}

const SHOT = /^([A-Z]\d{2})-([a-z0-9]+)-([a-z0-9-]+)\.[a-z]+$/i;

export function parseShot(file: string): { id: string; viewport: string; state: string } | null {
  const m = SHOT.exec(file);
  return m ? { id: m[1]!, viewport: m[2]!, state: m[3]! } : null;
}

function stem(file: string): string {
  const dot = file.lastIndexOf('.');
  return dot === -1 ? file : file.slice(0, dot);
}

function isImage(file: string, config: SebelahConfig): boolean {
  const ext = file.slice(file.lastIndexOf('.') + 1).toLowerCase();
  return config.imageExtensions.includes(ext);
}

/** Reference files for one reference ID, sorted for stable output. */
export function filesForRef(refId: string, files: string[], config: SebelahConfig): string[] {
  return files
    .filter((f) => isImage(f, config))
    .filter((f) => {
      const s = stem(f);
      return s === refId || s.endsWith(`-${refId}`);
    })
    .sort();
}

/** True when the reference ID's prefix belongs to another viewport. */
function otherViewport(refId: string, viewport: string, config: SebelahConfig): boolean {
  const vp = config.referenceViewportByPrefix[refId.charAt(0)];
  return vp !== undefined && vp !== viewport;
}

export function pairShots(ours: string[], refFiles: string[], doc: ParityDoc, config: SebelahConfig): Pair[] {
  const items = new Map(doc.item.map((i) => [i.id, i]));
  const pairs: Pair[] = [];
  for (const file of [...ours].sort()) {
    const shot = parseShot(file);
    if (!shot) continue;
    const item = items.get(shot.id);
    const refIds = (item?.bukti.rujukan ?? []).filter((r) => !otherViewport(r, shot.viewport, config));
    const references = [...new Set(refIds.flatMap((r) => filesForRef(r, refFiles, config)))];
    pairs.push({ ...shot, keterangan: item?.keterangan ?? '', ours: file, references });
  }
  return pairs;
}
