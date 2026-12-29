// The notes store (Zustand). Every change is an operation: applied to the
// in-memory snapshot at once, then committed to storage with its log entry
// (writes queue in order), then announced on a BroadcastChannel so other tabs
// re-read storage (W14). Storage is injected: IndexedDB in the app, memory in
// tests and in memory mode (C05).
import { createStore } from 'zustand/vanilla';
import imageRules from '../data/images.json';
import rules from '../data/rules.json';
import { materialize, type Seed } from '../data/seed.ts';
import { imageUrls, usedImages, type Picture } from './images.ts';
import type { Note, NoteBody, NoteImage, NoteStorage, Reminder, Snapshot } from './model.ts';
import { copyNote, patchManyOp, pinTarget, toggledBody, toggleLabelManyOp } from './bulk.ts';
import { createLabelOp, deleteLabelOp, findByName, renameLabelOp, toggleLabelOp } from './labels.ts';
import { about, apply, expiredTrash, invert, isEmptyNote, onlyMine, without, updateOp, type LogEntry, type NotePatch, type Op } from './ops.ts';
import { loadOrSeed, resetDemo } from './seeding.ts';
import { moveOp, topOrder } from './order.ts';
import { createBacklog } from './backlog.ts';
import type { Kept } from './kept.ts';
import { createMarks, settle, type News, type Step } from './marks.ts';

export type LoadStatus = 'loading' | 'ready' | 'memory';

export type Draft = {
  title: string;
  body: NoteBody;
  pinned?: boolean;
  color?: string;
  labelIds?: string[];
  images?: NoteImage[] | undefined;
  reminder?: Reminder | null;
  /** Archive the new note at once, as its own undo step: Undo leaves the note in Notes. */
  archived?: boolean;
};

/** The subset of BroadcastChannel the store uses. */
export type SyncChannel = {
  postMessage(msg: unknown): void;
  addEventListener(type: 'message', fn: (e: { data: unknown }) => void): void;
  close(): void;
};

export type Deps = {
  /** Opens storage; a rejection switches the store to memory mode. */
  open: () => Promise<NoteStorage>;
  memory: () => NoteStorage;
  channel: SyncChannel | null;
  seed: Seed;
  now?: () => Date;
  newId?: () => string;
  newLabelId?: () => string;
  newItemId?: () => string;
  newImageId?: () => string;
  /** The undo history the last page of this tab left (kept.ts). */
  kept?: () => Kept | null;
};

/** Operations this tab can undo and redo. It waits out a reload (kept.ts) and ends with the tab; the stored log is the record. */
export type History = { undo: Step[]; redo: Step[] };

/** One step of undo or redo: the step, the part of it that ran, and how many changes of another tab stayed. */
export type Walked = { step: Op; ran: Op | null; kept: number; stored: Promise<void> };

export type NotesState = {
  snapshot: Snapshot | null;
  status: LoadStatus;
  log: LogEntry[];
  /** Writes queued but not yet in storage. */
  saving: number;
  /** Storage refused a change that is still on screen; retrySave() or the next good write stores it. */
  unsaved: boolean;
  history: History;
  /** The note the open composer is writing: stored already, not shown in the grid yet. */
  composing: string | null;
  init(): Promise<void>;
  /** Applies, stores and logs `op`; it joins the undo history unless `record` is false. */
  dispatch(op: Op | null, record?: boolean): Promise<void>;
  /** Adds an operation that is already applied to the undo history (see drafts.ts); null does nothing. */
  record(op: Op | null): void;
  setComposing(id: string | null): void;
  /**
   * Takes the newest step back (or does it again), leaving alone what another
   * tab has changed since (ADR 0052). On screen at once; null with no step left.
   */
  walk(way: 'undo' | 'redo'): Walked | null;
  undo(): Promise<boolean>;
  redo(): Promise<boolean>;
  /** The note `draft` would become; stores nothing. */
  build(draft: Draft): Note;
  create(draft: Draft): Promise<string | null>;
  patch(id: string, patch: NotePatch): Promise<void>;
  trash(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  /** Removes the notes for good: Undo does not bring them back, so their steps leave the undo history too. */
  deleteForever(ids: string[]): Promise<void>;
  emptyTrash(): Promise<void>;
  /** Creates a label (or finds the one with that name, any case) and returns its id; null for an empty name. */
  createLabel(name: string): Promise<string | null>;
  renameLabel(id: string, name: string): Promise<boolean>;
  deleteLabel(id: string): Promise<void>;
  toggleLabel(noteId: string, labelId: string): Promise<void>;
  /** W11: puts the label on every note when any lacks it, otherwise takes it off them all. */
  toggleLabelMany(ids: string[], labelId: string): Promise<void>;
  /** Sets or clears (null) a reminder on each note (W12). */
  setReminder(ids: string[], reminder: Reminder | null): Promise<void>;
  /** W11 bulk actions: each is one operation, so one undo step. */
  patchMany(ids: string[], patch: NotePatch): Promise<void>;
  /** Pins every note when any is unpinned, otherwise unpins them all. */
  togglePinMany(ids: string[]): Promise<void>;
  trashMany(ids: string[]): Promise<void>;
  /** W15 Make a copy: returns the new ids, in the order given. */
  copyMany(ids: string[]): Promise<string[]>;
  /** W15 Show (`list`) or hide (`text`) checkboxes. */
  setBodyKind(id: string, kind: NoteBody['kind']): Promise<void>;
  /** M09: moves the note `id` to the index `to` within `section` (note ids in display order); one undo step. */
  move(section: string[], id: string, to: number): Promise<void>;
  /** Stores a picture; the caller then puts the returned reference on a note. */
  addImage(picture: Picture): Promise<NoteImage>;
  /** An object URL for a stored picture, or null when it is gone. */
  imageUrl(id: string): Promise<string | null>;
  reset(): Promise<void>;
  refresh(): Promise<void>;
  /** Tries again to store the changes storage refused. */
  retrySave(): Promise<void>;
  /** Resolves once every queued write has reached storage. */
  flushed(): Promise<void>;
  /** The undo history for the next page of this tab; null when a change on screen is not stored, or there is no history. */
  keep(): Kept | null;
};

export function createNotesStore(deps: Deps) {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => `note-${crypto.randomUUID()}`);
  const newLabelId = deps.newLabelId ?? (() => `label-${crypto.randomUUID()}`);
  const newItemId = deps.newItemId ?? (() => `item-${crypto.randomUUID()}`);
  const newImageId = deps.newImageId ?? (() => `image-${crypto.randomUUID()}`);
  const tab = Math.random().toString(36).slice(2);
  let storage: NoteStorage | null = null;
  let queue: Promise<void> = Promise.resolve();
  const urls = imageUrls(() => storage);
  const backlog = createBacklog();

  const marks = createMarks(tab);

  const announce = () => deps.channel?.postMessage({ type: 'changed', from: tab });
  /** Sent at once, ahead of the notes themselves: whose a field is must be known before its new value shows. */
  const tell = (news: News, to?: string) => deps.channel?.postMessage({ type: 'marks', from: tab, to, ...news });

  return createStore<NotesState>()((set, get) => {
    const find = (id: string) => get().snapshot?.notes.find((n) => n.id === id);
    const findAll = (ids: string[]) => ids.map(find).filter((n): n is Note => n !== undefined);

    /** Takes the steps of notes that are gone for good out of the undo history. */
    const forget = (gone: ReadonlySet<string>) => {
      if (gone.size === 0) return;
      const kept = (steps: Step[]) =>
        steps.flatMap((step) => {
          const op = without(step.op, gone);
          return op ? [{ ...step, op }] : [];
        });
      set({ history: { undo: kept(get().history.undo), redo: kept(get().history.redo) } });
    };

    /** `op`, already applied, as a step for the undo history; the other tabs hear which fields it wrote. */
    const marked = (op: Op): Step => {
      const step = marks.step(op);
      tell({ marks: Object.fromEntries(Object.keys(step.on).map((field) => [field, step.id])), gone: [] });
      return step;
    };

    const store = async (entry: LogEntry) => {
      // It builds on a change that is not stored yet, so it goes in after that one.
      if (backlog.holds(entry.op)) return backlog.add(entry);
      try {
        await storage?.commit([entry]);
      } catch {
        return backlog.add(entry);
      }
      announce();
    };

    const write = (entry: LogEntry) => {
      set({ saving: get().saving + 1 });
      queue = queue
        .then(() => store(entry))
        // A write that went through may have freed the space an earlier one needed.
        .then(storeBacklog)
        .finally(() => set({ saving: get().saving - 1, unsaved: !backlog.isEmpty() }));
      return queue;
    };

    /** Stores what was refused before, in the order it was done. Still refused: it stays in the backlog. */
    const storeBacklog = async () => {
      if (!storage || backlog.isEmpty()) return;
      try {
        await storage.commit(backlog.entries());
      } catch {
        return;
      }
      backlog.clear();
      announce();
    };

    return {
      snapshot: null,
      status: 'loading',
      log: [],
      saving: 0,
      unsaved: false,
      history: { undo: [], redo: [] },
      composing: null,

      async init() {
        let status: LoadStatus = 'ready';
        try {
          storage = await deps.open();
        } catch {
          storage = deps.memory();
          status = 'memory';
        }
        const loaded = await loadOrSeed(storage, deps.seed, now());
        let snapshot: Snapshot = { notes: loaded.notes, labels: loaded.labels };
        set({ snapshot, status });
        const kept = deps.kept?.() ?? null;
        if (kept && status === 'ready') {
          marks.recall(kept.marks);
          set({ history: kept.history });
          // A note deleted for good while this page was away takes its steps with it. One that Redo makes again was not.
          const [undo, redo] = [kept.history.undo, kept.history.redo].map((steps) => steps.map((step) => about(step.op)));
          const here = new Set([...snapshot.notes.map((n) => n.id), ...redo!.flatMap((s) => s.made)]);
          forget(new Set([...undo!, ...redo!].flatMap((s) => s.all).filter((id) => !here.has(id))));
        }
        const expired = expiredTrash(snapshot.notes, now(), rules.trashDays);
        if (expired) {
          snapshot = apply(snapshot, expired);
          set({ snapshot });
          await write({ at: now().toISOString(), op: expired });
        }
        // Pictures no note shows any more go at the next start, but only once
        // they are old: a new one may belong to a draft open in another tab.
        const before = new Date(now().getTime() - imageRules.orphanDays * 86_400_000).toISOString();
        void storage.pruneImages(usedImages(snapshot), before).catch(() => undefined);
        deps.channel?.addEventListener('message', (e) => {
          const msg = e.data as ({ type?: string; from?: string; to?: string } & Partial<News>) | null;
          if (!msg || msg.from === tab || (msg.to && msg.to !== tab)) return;
          if (msg.type === 'changed') void get().refresh();
          if (msg.type === 'hello') tell({ marks: marks.all(), gone: [] }, msg.from);
          if (msg.type !== 'marks') return;
          (msg.to ? marks.learn : marks.hear)(msg.marks ?? {});
          const { history } = get();
          if (msg.gone?.length) set({ history: { undo: settle(history.undo, msg.gone), redo: settle(history.redo, msg.gone) } });
        });
        // The tabs that are open already know which steps are on top.
        deps.channel?.postMessage({ type: 'hello', from: tab });
      },

      async dispatch(op, record = true) {
        const snapshot = get().snapshot;
        if (!op || !snapshot) return;
        const entry: LogEntry = { at: now().toISOString(), op };
        const next = apply(snapshot, op);
        set({ snapshot: next, log: [...get().log, entry].slice(-rules.logLimit) });
        if (record) get().record(op);
        await write(entry);
      },

      walk(way) {
        const { history, snapshot } = get();
        const step = history[way].at(-1);
        if (!step || !snapshot) return null;
        const { op: ran, kept } = onlyMine(way === 'undo' ? invert(step.op) : step.op, snapshot, marks.holds(step, way));
        const rest = history[way].slice(0, -1);
        if (way === 'undo') {
          const news = marks.takeBack(step);
          // The way back holds only what ran, so it cannot touch the rest either.
          const back = ran ? [marks.undone(step, invert(ran))] : [];
          set({ history: { undo: settle(rest, news.gone), redo: settle([...history.redo, ...back], news.gone) } });
          tell(news);
        } else {
          set({ history: { undo: ran ? [...history.undo, marked(ran)] : history.undo, redo: rest } });
        }
        return { step: step.op, ran, kept, stored: get().dispatch(ran, false) };
      },

      async undo() {
        const walked = get().walk('undo');
        await walked?.stored;
        return walked !== null;
      },

      async redo() {
        const walked = get().walk('redo');
        await walked?.stored;
        return walked !== null;
      },

      build(draft) {
        const at = now().toISOString();
        return {
          id: newId(),
          title: draft.title,
          body: draft.body,
          pinned: draft.pinned ?? false,
          archived: false,
          trashedAt: null,
          color: draft.color ?? 'default',
          labelIds: [...(draft.labelIds ?? [])],
          ...(draft.images?.length ? { images: draft.images } : {}),
          reminder: draft.reminder?.at ?? null,
          ...(draft.reminder?.repeat ? { repeat: draft.reminder.repeat } : {}),
          order: topOrder(get().snapshot?.notes ?? [], at),
          createdAt: at,
          updatedAt: at,
        };
      },

      record(op) {
        if (op) set({ history: { undo: [...get().history.undo, marked(op)].slice(-rules.undoLimit), redo: [] } });
      },

      setComposing(id) {
        set({ composing: id });
      },

      async create(draft) {
        if (isEmptyNote(draft)) return null;
        const note = get().build(draft);
        // Both operations reach the snapshot before the first await, so an
        // archived note never flashes in the grid.
        const created = get().dispatch({ type: 'create', note });
        if (draft.archived) await get().dispatch(updateOp(note, { archived: true, pinned: false }));
        await created;
        return note.id;
      },

      async patch(id, patch) {
        const note = find(id);
        if (!note) return;
        const content = 'title' in patch || 'body' in patch || 'images' in patch;
        const op = updateOp(note, patch);
        // Content edits move the "Edited" time; pin, colour and archive do not (W03).
        if (op && op.type === 'update' && content) {
          op.before.updatedAt = note.updatedAt;
          op.after.updatedAt = now().toISOString();
        }
        await get().dispatch(op);
      },

      async trash(id) {
        const note = find(id);
        if (note) await get().dispatch(updateOp(note, { trashedAt: now().toISOString(), pinned: false }));
      },

      async restore(id) {
        const note = find(id);
        if (note) await get().dispatch(updateOp(note, { trashedAt: null }));
      },

      async deleteForever(ids) {
        const ops: Op[] = findAll(ids).map((note) => ({ type: 'delete', note }));
        if (ops.length === 0) return;
        forget(new Set(ids));
        await get().dispatch(ops.length === 1 ? ops[0]! : { type: 'batch', ops }, false);
      },

      async emptyTrash() {
        await get().deleteForever((get().snapshot?.notes ?? []).filter((n) => n.trashedAt !== null).map((n) => n.id));
      },

      async createLabel(name) {
        const labels = get().snapshot?.labels ?? [];
        const existing = findByName(labels, name);
        if (existing) return existing.id;
        const id = newLabelId();
        const op = createLabelOp(labels, name, id);
        if (!op) return null;
        await get().dispatch(op);
        return id;
      },

      async renameLabel(id, name) {
        const op = renameLabelOp(get().snapshot?.labels ?? [], id, name);
        await get().dispatch(op);
        return op !== null;
      },

      async deleteLabel(id) {
        const snapshot = get().snapshot;
        if (snapshot) await get().dispatch(deleteLabelOp(snapshot, id));
      },

      async toggleLabel(noteId, labelId) {
        const note = find(noteId);
        if (note) await get().dispatch(toggleLabelOp(note, labelId));
      },

      async toggleLabelMany(ids, labelId) {
        await get().dispatch(toggleLabelManyOp(findAll(ids), labelId));
      },

      async setReminder(ids, reminder) {
        await get().dispatch(patchManyOp(findAll(ids), () => ({ reminder: reminder?.at ?? null, repeat: reminder?.repeat })));
      },

      async patchMany(ids, patch) {
        await get().dispatch(patchManyOp(findAll(ids), () => patch));
      },

      async togglePinMany(ids) {
        const notes = findAll(ids);
        const pinned = pinTarget(notes);
        await get().dispatch(patchManyOp(notes, () => ({ pinned })));
      },

      async trashMany(ids) {
        const at = now().toISOString();
        await get().dispatch(patchManyOp(findAll(ids), () => ({ trashedAt: at, pinned: false })));
      },

      async copyMany(ids) {
        const at = now().toISOString();
        // Copies land on top, in the order given (the first one highest).
        const top = topOrder(get().snapshot?.notes ?? [], at);
        const copies = findAll(ids).map((n, i, all) => copyNote(n, newId(), at, newItemId, top + all.length - 1 - i));
        if (copies.length === 0) return [];
        const ops: Op[] = copies.map((note) => ({ type: 'create', note }));
        await get().dispatch(ops.length === 1 ? ops[0]! : { type: 'batch', ops });
        return copies.map((c) => c.id);
      },

      async setBodyKind(id, kind) {
        const note = find(id);
        const body = note && toggledBody(note.body, kind, newItemId);
        if (body) await get().patch(id, { body });
      },

      async move(section, id, to) {
        const notes = findAll(section);
        if (notes.length !== section.length) return;
        await get().dispatch(moveOp(notes, id, to));
      },

      async addImage(picture) {
        if (!storage) throw new Error('storage is not open');
        const image: NoteImage = { id: newImageId(), width: picture.width, height: picture.height };
        await storage.putImage({ ...picture, ...image, at: now().toISOString() });
        return image;
      },

      imageUrl: (id) => urls.get(id),

      async reset() {
        const data = storage ? await resetDemo(storage, deps.seed, now()) : materialize(deps.seed, now());
        backlog.clear();
        marks.clear();
        set({ snapshot: data, log: [], history: { undo: [], redo: [] }, unsaved: false });
        urls.clear();
        announce();
      },

      async refresh() {
        if (!storage) return;
        let seen: Promise<void>;
        let stored: Snapshot;
        do {
          seen = queue;
          await seen;
          stored = await storage.read();
        } while (seen !== queue); // a change made during the read is not in it
        const shown = get().snapshot;
        const next = backlog.over(stored);
        // On screen here but no longer stored: another tab deleted it for good.
        // A note this tab took away itself is not on screen, so its redo stays.
        const left = new Set(next.notes.map((n) => n.id));
        forget(new Set(shown?.notes.map((n) => n.id).filter((id) => !left.has(id))));
        set({ snapshot: next });
      },

      retrySave() {
        set({ saving: get().saving + 1 });
        queue = queue
          .then(async () => {
            await storeBacklog();
            if (backlog.isEmpty() || get().status !== 'ready') return;
            // Still refused: the connection itself may be closed, so open a new one.
            storage = await deps.open();
            await storeBacklog();
          })
          .catch(() => undefined)
          .finally(() => set({ saving: get().saving - 1, unsaved: !backlog.isEmpty() }));
        return queue;
      },

      flushed() {
        return queue;
      },

      keep() {
        const { history, unsaved } = get();
        return unsaved || history.undo.length + history.redo.length === 0 ? null : { history, marks: marks.all() };
      },
    };
  });
}

export type NotesStore = ReturnType<typeof createNotesStore>;
