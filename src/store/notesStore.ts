// The notes store (Zustand). Every change is an operation: applied to the
// in-memory snapshot at once, then committed to storage with its log entry
// (writes queue in order), then announced on a BroadcastChannel so other tabs
// re-read storage (W14). Storage is injected: IndexedDB in the app, memory in
// tests and in memory mode (C05).
import { createStore } from 'zustand/vanilla';
import rules from '../data/rules.json';
import { materialize, type Seed } from '../data/seed.ts';
import type { Note, NoteBody, NoteStorage, Snapshot } from './model.ts';
import { apply, expiredTrash, isEmptyNote, touched, updateOp, type LogEntry, type NotePatch, type Op } from './ops.ts';
import { loadOrSeed, resetDemo } from './seeding.ts';

export type LoadStatus = 'loading' | 'ready' | 'memory';

export type Draft = { title: string; body: NoteBody; pinned?: boolean; color?: string };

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
};

export type NotesState = {
  snapshot: Snapshot | null;
  status: LoadStatus;
  log: LogEntry[];
  /** Writes queued but not yet in storage. */
  saving: number;
  init(): Promise<void>;
  dispatch(op: Op | null): Promise<void>;
  create(draft: Draft): Promise<string | null>;
  patch(id: string, patch: NotePatch): Promise<void>;
  trash(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  deleteForever(id: string): Promise<void>;
  emptyTrash(): Promise<void>;
  reset(): Promise<void>;
  refresh(): Promise<void>;
  /** Resolves once every queued write has reached storage. */
  flushed(): Promise<void>;
};

export function createNotesStore(deps: Deps) {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => `note-${crypto.randomUUID()}`);
  const tab = Math.random().toString(36).slice(2);
  let storage: NoteStorage | null = null;
  let queue: Promise<void> = Promise.resolve();

  const announce = () => deps.channel?.postMessage({ type: 'changed', from: tab });

  return createStore<NotesState>()((set, get) => {
    const find = (id: string) => get().snapshot?.notes.find((n) => n.id === id);

    const write = (entry: LogEntry, next: Snapshot) => {
      const { put, del } = touched(entry.op);
      const notes = next.notes.filter((n) => put.has(n.id));
      set({ saving: get().saving + 1 });
      queue = queue
        .then(() => storage?.commit(entry, notes, [...del]))
        .then(announce, () => undefined)
        .finally(() => set({ saving: get().saving - 1 }));
      return queue;
    };

    return {
      snapshot: null,
      status: 'loading',
      log: [],
      saving: 0,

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
        const expired = expiredTrash(snapshot.notes, now(), rules.trashDays);
        if (expired) {
          snapshot = apply(snapshot, expired);
          set({ snapshot });
          await write({ at: now().toISOString(), op: expired }, snapshot);
        }
        deps.channel?.addEventListener('message', (e) => {
          const msg = e.data as { type?: string; from?: string } | null;
          if (msg?.type === 'changed' && msg.from !== tab) void get().refresh();
        });
      },

      async dispatch(op) {
        const snapshot = get().snapshot;
        if (!op || !snapshot) return;
        const entry: LogEntry = { at: now().toISOString(), op };
        const next = apply(snapshot, op);
        set({ snapshot: next, log: [...get().log, entry].slice(-rules.logLimit) });
        await write(entry, next);
      },

      async create(draft) {
        if (isEmptyNote(draft)) return null;
        const at = now().toISOString();
        const note: Note = {
          id: newId(),
          title: draft.title,
          body: draft.body,
          pinned: draft.pinned ?? false,
          archived: false,
          trashedAt: null,
          color: draft.color ?? 'default',
          labelIds: [],
          reminder: null,
          createdAt: at,
          updatedAt: at,
        };
        await get().dispatch({ type: 'create', note });
        return note.id;
      },

      async patch(id, patch) {
        const note = find(id);
        if (!note) return;
        const content = 'title' in patch || 'body' in patch;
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

      async deleteForever(id) {
        const note = find(id);
        if (note) await get().dispatch({ type: 'delete', note });
      },

      async emptyTrash() {
        const ops: Op[] = (get().snapshot?.notes ?? []).filter((n) => n.trashedAt !== null).map((note) => ({ type: 'delete', note }));
        if (ops.length) await get().dispatch({ type: 'batch', ops });
      },

      async reset() {
        const data = storage ? await resetDemo(storage, deps.seed, now()) : materialize(deps.seed, now());
        set({ snapshot: data, log: [] });
        announce();
      },

      async refresh() {
        if (!storage) return;
        await queue;
        set({ snapshot: await storage.read() });
      },

      flushed() {
        return queue;
      },
    };
  });
}

export type NotesStore = ReturnType<typeof createNotesStore>;
