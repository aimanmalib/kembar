// Which step wrote each field last, in every open tab (ADR 0066). A value alone
// cannot tell whose it is: once the other tab has undone the change below mine,
// my undo must not bring that change back.
import { fieldsOf, readBefore, withBefore, type Holds, type Op } from './ops.ts';

/** Field → the step that wrote it last; null is what was there before any step. */
export type Marks = Record<string, string | null>;
/** One step of the undo history: its operation, its id, and the step each of its fields was written over. */
export type Step = { op: Op; id: string; on: Marks };
/** A step that was undone while another one stood on it: the one above now stands on `on`, over `value`. */
export type Gone = { field: string; step: string; value: unknown; on: string | null };
/** What a tab tells the others when it does, undoes or redoes a step. */
export type News = { marks: Marks; gone: Gone[] };

/** The steps with every undone step below them taken out. */
export function settle(steps: Step[], gone: Gone[]): Step[] {
  return steps.map((step) =>
    gone.reduce((s, g) => (s.on[g.field] === g.step ? { ...s, on: { ...s.on, [g.field]: g.on }, op: withBefore(s.op, g.field, g.value) } : s), step),
  );
}

export function createMarks(tab: string) {
  const by = new Map<string, string | null>();
  /** Fields as they were before a reload: another tab that is open knows better. */
  const old = new Set<string>();
  let made = 0;
  const at = (field: string) => by.get(field) ?? null;
  const write = (marks: Marks) =>
    Object.entries(marks).forEach(([field, step]) => {
      by.set(field, step);
      old.delete(field);
    });

  return {
    /** Makes `op`, already applied, the newest step on each of its fields. */
    step(op: Op): Step {
      const id = `${tab}:${++made}`;
      const fields = fieldsOf(op);
      const on = Object.fromEntries(fields.map((f) => [f, at(f)]));
      write(Object.fromEntries(fields.map((f) => [f, id])));
      return { op, id, on };
    },

    /** Whether a field is still as `step` left it (undo), or as its undo left it (redo). */
    holds: (step: Step, way: 'undo' | 'redo'): Holds => (field) =>
      !(field in step.on) || at(field) === (way === 'undo' ? step.id : step.on[field]),

    /** Takes an undone step out: the one below it is the newest again, or the one above now stands on that. */
    takeBack(step: Step): News {
      const marks: Marks = {};
      const gone: Gone[] = [];
      for (const [field, on] of Object.entries(step.on)) {
        if (at(field) === step.id) marks[field] = on;
        else gone.push({ field, step: step.id, value: readBefore(step.op, field), on });
      }
      write(marks);
      return { marks, gone };
    },

    /** What redo needs of an undone step: the part that ran. */
    undone: ({ id, on }: Step, op: Op): Step => ({ op, id, on: Object.fromEntries(fieldsOf(op).map((f) => [f, on[f] ?? null])) }),

    hear: write,
    /** For a tab that has just opened; what it did in the meantime is newer. */
    learn: (marks: Marks) => write(Object.fromEntries(Object.entries(marks).filter(([field]) => !by.has(field) || old.has(field)))),
    all: (): Marks => Object.fromEntries(by),
    /** After a reload: what this tab knew before it. */
    recall(marks: Marks) {
      write(marks);
      Object.keys(marks).forEach((field) => old.add(field));
    },
    clear() {
      by.clear();
      old.clear();
    },
  };
}
