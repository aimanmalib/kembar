// `--ukur`: measures every pair of captures and frame folders, and writes only
// numbers and file names (never a picture) to laporan/sebelah.json (ADR 0049).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { splitFrames } from '../latihan-visual/bingkai.ts';
import type { StripNote } from '../latihan-visual/bingkai.ts';
import type { ParityDoc } from '../pariti/schema.ts';
import { measureMotion, measureShot } from './measure.ts';
import type { MotionNumbers, Picture, ShotNumbers } from './measure.ts';
import { pairShots } from './pair.ts';
import type { SebelahConfig } from './pair.ts';

export interface SebelahReport {
  generatedAt: string;
  limits: SebelahConfig['measure'];
  shots: ({ ours: string; reference: string } & ShotNumbers)[];
  motion: { name: string; ours: MotionNumbers; reference: MotionNumbers }[];
  /** Files with nothing to compare against, so a missing half is never silent. */
  withoutPartner: { ours: string[]; reference: string[] };
}

const PNG_NAME = /\.png$/i;

function readPicture(path: string): Picture {
  try {
    return PNG.sync.read(readFileSync(path));
  } catch (error) {
    throw new Error(`${path}: not a readable PNG (${(error as Error).message})`);
  }
}

const inOrder = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

/**
 * Folders of numbered PNG frames; an optional frames.json holds {"framesPerSecond": 60}.
 * With "shownFor" in it, the folder holds one PNG: the frames as a strip (`joinFrames`).
 */
function motionOf(dir: string, config: SebelahConfig): MotionNumbers {
  const names = readdirSync(dir).filter((f) => PNG_NAME.test(f)).sort(inOrder);
  const own = join(dir, 'frames.json');
  const note = existsSync(own) ? (JSON.parse(readFileSync(own, 'utf8')) as Partial<StripNote>) : undefined;
  const rate = note ? Number(note.framesPerSecond) : config.measure.motion.framesPerSecond;
  if (note?.shownFor) {
    if (names.length !== 1) throw new Error(`${dir}: frames.json describes one strip and the folder holds ${names.length} PNG files`);
    return measureMotion(splitFrames(readPicture(join(dir, names[0]!)), note.shownFor, dir), rate, config.measure, dir);
  }
  // One frame at a time: a recording at 1440 px does not fit in memory comfortably.
  function* frames(): Generator<Picture> {
    for (const name of names) yield readPicture(join(dir, name));
  }
  return measureMotion(frames(), rate, config.measure, dir);
}

function list(dir: string): { pictures: string[]; folders: string[] } {
  const entries = readdirSync(dir, { withFileTypes: true });
  return {
    pictures: entries.filter((e) => e.isFile() && PNG_NAME.test(e.name)).map((e) => e.name).sort(inOrder),
    folders: entries
      .filter((e) => e.isDirectory() && readdirSync(join(dir, e.name)).some((f) => PNG_NAME.test(f)))
      .map((e) => e.name).sort(inOrder),
  };
}

/** Same file name on both sides, then the pairs named by the parity list. */
export function pairPictures(ours: string[], reference: string[], doc: ParityDoc, config: SebelahConfig): { ours: string; reference: string }[] {
  const named = ours.filter((f) => reference.includes(f)).map((f) => ({ ours: f, reference: f }));
  const listed = pairShots(ours.filter((f) => !reference.includes(f)), reference, doc, config)
    .flatMap((p) => (p.references[0] ? [{ ours: p.ours, reference: p.references[0] }] : []));
  return [...named, ...listed];
}

/** Measures everything that has a partner; throws one error that names every problem found. */
export function measureFolders(oursDir: string, refDir: string, doc: ParityDoc, config: SebelahConfig, generatedAt: string): SebelahReport {
  const ours = list(oursDir);
  const reference = list(refDir);
  const pairs = pairPictures(ours.pictures, reference.pictures, doc, config);
  const moving = ours.folders.filter((f) => reference.folders.includes(f));
  if (pairs.length + moving.length === 0) throw new Error(`nothing to measure: no PNG or frame folder in ${oursDir} has a partner in ${refDir}`);

  const errors: string[] = [];
  const attempt = <T>(work: () => T): T[] => {
    try {
      return [work()];
    } catch (error) {
      errors.push((error as Error).message);
      return [];
    }
  };
  const shots = pairs.flatMap((p) => attempt(() => ({
    ...p,
    ...measureShot(readPicture(join(oursDir, p.ours)), readPicture(join(refDir, p.reference)), config.measure, p.ours),
  })));
  const motion = moving.flatMap((name) => attempt(() => ({
    name, ours: motionOf(join(oursDir, name), config), reference: motionOf(join(refDir, name), config),
  })));
  if (errors.length > 0) throw new Error(errors.join('\n'));

  const usedOurs = new Set([...pairs.map((p) => p.ours), ...moving]);
  const usedReference = new Set([...pairs.map((p) => p.reference), ...moving]);
  return {
    generatedAt,
    limits: config.measure,
    shots,
    motion,
    withoutPartner: {
      ours: [...ours.pictures, ...ours.folders].filter((f) => !usedOurs.has(f)),
      reference: [...reference.pictures, ...reference.folders].filter((f) => !usedReference.has(f)),
    },
  };
}

export function summary(report: SebelahReport): string {
  const length = (m: MotionNumbers) => `${m.milliseconds} ms${m.cutOff ? ' (cut off)' : ''}`;
  const lines = report.shots.flatMap((s) => [
    `${s.ours} against ${s.reference}, ${s.width}×${s.height}: pixels ${s.pixelsMatchPercent} %, edges ${s.edgesMatchPercent} %`,
    `  a blank ${s.blankPage.color} page: pixels ${s.blankPage.pixelsMatchPercent} %, edges ${s.blankPage.edgesMatchPercent} %`,
    ...s.worstBoxes.map((b) => `  box ${b.x},${b.y} ${b.width}×${b.height}: ${b.pixelsMatchPercent} %`),
  ]);
  for (const m of report.motion) lines.push(`${m.name}: ours ${length(m.ours)}, reference ${length(m.reference)}`);
  const { ours, reference } = report.withoutPartner;
  if (ours.length + reference.length > 0) lines.push(`without a partner: ours ${ours.length}, reference ${reference.length}`);
  return lines.join('\n');
}
