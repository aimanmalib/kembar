// Undo in every open tab, in any order (ADR 0066): a field always holds the
// last change that nobody has undone. Real stores over one storage.
import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../src/store/memory.ts';
import type { Label, Note, Reminder, Snapshot } from '../src/store/model.ts';
import { createNotesStore, type NotesStore, type SyncChannel } from '../src/store/notesStore.ts';
import { historyText } from '../src/store/walkHistory.ts';
import { random } from '../src/checks/random.ts';
import ui from '../src/data/ui.json';
import { note } from './fixtures/notes.ts';

const LABELS: Label[] = [
  { id: 'label-1', name: 'One' },
  { id: 'label-2', name: 'Two' },
];

/** Tabs over one storage; `open` adds one at any time. */
function browser(notes: Note[], labels: Label[] = LABELS) {
  const storage = memoryStorage({ notes, labels });
  const ears = new Map<number, (e: { data: unknown }) => void>();
  const tabs: NotesStore[] = [];
  const open = async (): Promise<NotesStore> => {
    const me = tabs.length;
    const channel: SyncChannel = {
      // A real channel copies what it carries and never calls the sender back.
      postMessage: (data) => ears.forEach((hear, who) => who !== me && hear({ data: structuredClone(data) })),
      addEventListener: (_type, fn) => void ears.set(me, fn),
      close: () => void ears.delete(me),
    };
    const store = createNotesStore({ open: async () => storage, memory: () => memoryStorage(), channel, seed: { labels: [], notes: [] } });
    tabs.push(store);
    await store.getState().init();
    return store;
  };
  /** Every tab shows what is stored; returns it. */
  const settled = async (): Promise<Snapshot> => {
    for (const t of tabs) await t.getState().flushed();
    for (const t of tabs) await t.getState().refresh();
    return storage.read();
  };
  return { tabs, open, settled };
}

/** One change after another, everything stored and seen in between. */
async function inTurn(settled: () => Promise<Snapshot>, ...steps: (() => unknown)[]): Promise<Snapshot> {
  for (const step of steps) {
    await step();
    await settled();
  }
  return settled();
}

describe('undo in both tabs', () => {
  const start = () => [note('note-1', { color: 'purple', title: 'Quotes' }), note('note-2', { order: 1 })];

  it('does not bring back a change the other tab has already undone', async () => {
    const { open, settled } = browser(start());
    const [a, b] = [await open(), await open()];
    const end = await inTurn(
      settled,
      () => a.getState().patchMany(['note-1', 'note-2'], { color: 'yellow' }),
      () => b.getState().patch('note-1', { color: 'green' }),
      () => a.getState().undo(),
      () => b.getState().undo(),
    );
    expect(end.notes.map((n) => n.color)).toEqual(['purple', 'default']);
  });

  it('still goes back to a change that stands', async () => {
    const { open, settled } = browser(start());
    const [a, b] = [await open(), await open()];
    const end = await inTurn(settled, () => a.getState().patch('note-1', { color: 'yellow' }), () => b.getState().patch('note-1', { color: 'green' }), () => b.getState().undo());
    expect(end.notes[0]?.color).toBe('yellow');
  });

  it('knows whose change it is when both tabs chose the same value', async () => {
    const { open, settled } = browser(start());
    const [a, b] = [await open(), await open()];
    const end = await inTurn(
      settled,
      () => a.getState().patch('note-1', { color: 'yellow' }),
      () => b.getState().patch('note-1', { color: 'green' }),
      () => b.getState().patch('note-1', { color: 'yellow' }),
      () => a.getState().undo(),
    );
    expect(end.notes[0]?.color).toBe('yellow');
  });

  it('holds for a tab opened later', async () => {
    const { open, settled } = browser(start());
    const a = await open();
    await inTurn(settled, () => a.getState().patch('note-1', { color: 'yellow' }));
    const b = await open();
    const end = await inTurn(settled, () => b.getState().patch('note-1', { color: 'green' }), () => a.getState().undo(), () => b.getState().undo());
    expect(end.notes[0]?.color).toBe('purple');
  });

  it('holds for the name of a label, a label on a note and a reminder', async () => {
    const { open, settled } = browser(start());
    const [a, b] = [await open(), await open()];
    const end = await inTurn(
      settled,
      () => a.getState().renameLabel('label-1', 'Uno'),
      () => a.getState().toggleLabel('note-1', 'label-2'),
      () => a.getState().setReminder(['note-1'], { at: '2026-03-01T09:00:00.000Z', repeat: 'daily' }),
      () => b.getState().renameLabel('label-1', 'Eins'),
      () => b.getState().toggleLabel('note-1', 'label-2'),
      () => b.getState().setReminder(['note-1'], { at: '2026-03-02T09:00:00.000Z' }),
      ...[a, a, a, b, b, b].map((t) => () => t.getState().undo()),
    );
    expect(end.labels[0]?.name).toBe('One');
    expect(end.notes[0]).toMatchObject({ labelIds: [], reminder: null });
  });

  it('says so when the step has nothing left to do', async () => {
    const { open, settled } = browser(start());
    const [a, b] = [await open(), await open()];
    await inTurn(settled, () => a.getState().toggleLabel('note-1', 'label-1'), () => b.getState().toggleLabel('note-1', 'label-1'), () => a.getState().undo());
    expect(historyText('undo', b.getState().walk('undo'))).toBe(ui.history.undoOvertaken);
  });
});

/** The value of a field as steps name it (fieldsOf in ops.ts). */
function read({ notes, labels }: Snapshot, field: string): unknown {
  const [id = '', key = '', label = ''] = field.split('/');
  if (id === 'label') return labels.find((l) => l.id === key)?.name;
  const n = notes.find((x) => x.id === id)!;
  if (key === 'label') return n.labelIds.includes(label);
  return key === 'reminder' ? `${n.reminder} ${n.repeat ?? null}` : n[key as keyof Note];
}

describe('random histories in two and three tabs', { timeout: 120_000 }, () => {
  const run = async (seed: number, count: number, late: boolean) => {
    const rnd = random(seed);
    const of = <T,>(list: readonly T[]): T => list[rnd.int({ min: 0, max: list.length - 1 })]!;
    const notes = [note('note-1'), note('note-2', { order: 1 })];
    const { tabs, open, settled } = browser(notes);
    for (let i = 0; i < (late ? 1 : count); i++) await open();
    const first = await settled();
    const edits: { step: string; field: string; value: unknown; undone: boolean }[] = [];
    let undos = 0;
    for (let n = 0; n < 16; n++) {
      if (late && n === 5) while (tabs.length < count) await open();
      const me = of(tabs).getState;
      const newest = () => me().history.undo.at(-1);
      const before = newest()?.id;
      const dice = rnd.int({ min: 1, max: 10 });
      if (dice <= 4 && newest()) {
        const { id } = newest()!;
        await me().walk('undo')!.stored;
        undos += 1;
        for (const e of edits) e.undone ||= e.step === id;
      } else if (dice === 5 && me().history.redo.length) await me().walk('redo')!.stored;
      else {
        const id = of(['note-1', 'note-2']);
        await of([
          () => me().patch(id, { color: of(['default', 'yellow', 'green']) }),
          () => me().patchMany(['note-1', 'note-2'], { color: of(['default', 'yellow', 'green']) }),
          () => me().patch(id, { title: of(['', 'a', 'b']) }),
          () => me().patch(id, { archived: of([true, false]) }),
          () => me().toggleLabel(id, of(LABELS).id),
          () => me().toggleLabelMany(['note-1', 'note-2'], of(LABELS).id),
          () => me().setReminder([id], of<Reminder | null>([null, { at: '2026-03-01T09:00:00.000Z' }, { at: '2026-03-01T09:00:00.000Z', repeat: 'daily' }])),
          () => me().renameLabel('label-1', of(['One', 'Uno', 'Eins'])),
        ])();
      }
      const made = newest();
      const now = await settled();
      if (made && made.id !== before && !edits.some((e) => e.step === made.id)) {
        for (const field of Object.keys(made.on)) edits.push({ step: made.id, field, value: read(now, field), undone: false });
      }
      for (const field of new Set(edits.map((e) => e.field))) {
        const left = edits.filter((e) => e.field === field && !e.undone).at(-1);
        const want = left ? left.value : read(first, field);
        for (const t of tabs) expect(read(t.getState().snapshot!, field), `seed ${seed}, step ${n}, ${field}`).toEqual(want);
      }
    }
    return undos;
  };

  for (const [count, late] of [
    [2, false],
    [3, false],
    [2, true],
    [3, true],
  ] as const) {
    it(`${count} tabs${late ? ', opened one after another' : ''}: every field holds the last change nobody has undone`, async () => {
      let undos = 0;
      for (let seed = 1; seed <= 400; seed++) undos += await run(seed, count, late);
      expect(undos).toBeGreaterThan(1000);
    });
  }
});
