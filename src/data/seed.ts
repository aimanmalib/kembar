// Demo seed, so a first visit is not an empty page. The content lives in
// seed.json; this module only checks its shape and turns it into stored records.
// Relative values (a reminder "tomorrow 09:00") are resolved against the clock
// at seeding time.
import type { Label, Note } from '../store/model.ts';

export type SeedNote = {
  title: string;
  text?: string;
  list?: [string, boolean][];
  pinned?: boolean;
  labels?: string[];
  color?: string;
  reminder?: { inDays: number; time: string };
  /** A file of this site, by its address. */
  picture?: { src: string; width: number; height: number; alt: string };
};

export type Seed = { labels: string[]; notes: SeedNote[] };

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Throws with a readable reason when seed.json drifts from the shape the app expects. */
export function checkSeed(seed: Seed): Seed {
  const labels = new Set(seed.labels);
  if (labels.size !== seed.labels.length) throw new Error('seed: duplicate label names');
  seed.notes.forEach((n, i) => {
    const where = `seed note ${i + 1} (${n.title || 'untitled'})`;
    if ((n.text === undefined) === (n.list === undefined)) throw new Error(`${where}: needs exactly one of text or list`);
    for (const l of n.labels ?? []) if (!labels.has(l)) throw new Error(`${where}: unknown label ${l}`);
    if (n.picture && !n.picture.src.startsWith('/')) throw new Error(`${where}: a picture must be a file of this site`);
    if (n.reminder && (!TIME.test(n.reminder.time) || !Number.isInteger(n.reminder.inDays))) {
      throw new Error(`${where}: reminder needs whole inDays and HH:MM time`);
    }
  });
  return seed;
}

/** Local-time reminder: `inDays` days after `now`, at HH:MM. */
export function reminderAt(now: Date, inDays: number, time: string): string {
  const [h, m] = time.split(':').map(Number);
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + inDays, h ?? 0, m ?? 0, 0, 0);
  return at.toISOString();
}

/**
 * Seed order = display order: the first note in seed.json is the newest, so it
 * sorts first in a newest-first grid. Ids are stable so a reset reproduces them.
 */
export function materialize(seed: Seed, now: Date): { notes: Note[]; labels: Label[] } {
  checkSeed(seed);
  const labels: Label[] = seed.labels.map((name, i) => ({ id: `label-${i + 1}`, name }));
  const idOf = new Map(labels.map((l) => [l.name, l.id]));
  const t = now.getTime();
  const notes: Note[] = seed.notes.map((n, i) => {
    const stamp = new Date(t - i * 60_000).toISOString();
    return {
      id: `note-${i + 1}`,
      title: n.title,
      body: n.list
        ? { kind: 'list', items: n.list.map(([text, checked], j) => ({ id: `note-${i + 1}-item-${j + 1}`, text, checked })) }
        : { kind: 'text', text: n.text ?? '' },
      pinned: n.pinned ?? false,
      archived: false,
      trashedAt: null,
      color: n.color ?? 'default',
      ...(n.picture && { images: [{ id: n.picture.src, width: n.picture.width, height: n.picture.height, alt: n.picture.alt }] }),
      labelIds: (n.labels ?? []).map((name) => idOf.get(name) as string),
      reminder: n.reminder ? reminderAt(now, n.reminder.inDays, n.reminder.time) : null,
      order: t - i * 60_000,
      createdAt: stamp,
      updatedAt: stamp,
    };
  });
  return { notes, labels };
}
