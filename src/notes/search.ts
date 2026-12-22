// W07 search: free text plus one type, label or colour filter, read from the
// /search URL so a search can be reloaded or shared. Pure.
import type { Label, Note } from '../store/model.ts';

export type NoteType = 'lists' | 'images' | 'reminders';

export type Query = {
  text: string;
  type: NoteType | null;
  label: string | null;
  color: string | null;
};

export const emptyQuery: Query = {
  text: '',
  type: null,
  label: null,
  color: null,
};

export function readQuery(params: URLSearchParams): Query {
  const type = params.get('type');
  return {
    text: params.get('q') ?? '',
    type: type === 'lists' || type === 'images' || type === 'reminders' ? type : null,
    label: params.get('label'),
    color: params.get('color'),
  };
}

export function writeQuery(q: Query): string {
  const p = new URLSearchParams();
  if (q.text) p.set('q', q.text);
  if (q.type) p.set('type', q.type);
  if (q.label) p.set('label', q.label);
  if (q.color) p.set('color', q.color);
  const s = p.toString();
  return s ? `/search?${s}` : '/search';
}

/** True when the query asks for something; an empty query shows the filter chips instead of results. */
export function isActive(q: Query): boolean {
  return q.text.trim() !== '' || q.type !== null || q.label !== null || q.color !== null;
}

function haystack(n: Note): string {
  const body = n.body.kind === 'text' ? n.body.text : n.body.items.map((i) => i.text).join('\n');
  return `${n.title}\n${body}`.toLocaleLowerCase();
}

/** Notes outside Trash (archived included) that match every part of the query. */
export function search(notes: Note[], labels: Label[], q: Query): Note[] {
  const words = q.text.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const labelId = q.label === null ? null : (labels.find((l) => l.name === q.label)?.id ?? '');
  return notes.filter(
    (n) =>
      n.trashedAt === null &&
      (q.type !== 'lists' || n.body.kind === 'list') &&
      (q.type !== 'images' || !!n.images?.length) &&
      (q.type !== 'reminders' || n.reminder !== null) &&
      (labelId === null || n.labelIds.includes(labelId)) &&
      (q.color === null || n.color === q.color) &&
      words.every((w) => haystack(n).includes(w)),
  );
}

export type Facets = { types: NoteType[]; labels: Label[]; colors: string[] };

/** Filter chips worth offering: only what at least one note outside Trash has. */
export function facets(notes: Note[], labels: Label[], colorOrder: string[]): Facets {
  const live = notes.filter((n) => n.trashedAt === null);
  const types: NoteType[] = [];
  if (live.some((n) => n.body.kind === 'list')) types.push('lists');
  if (live.some((n) => n.images?.length)) types.push('images');
  if (live.some((n) => n.reminder !== null)) types.push('reminders');
  return {
    types,
    labels: labels.filter((l) => live.some((n) => n.labelIds.includes(l.id))),
    colors: colorOrder.filter((c) => c !== 'default' && live.some((n) => n.color === c)),
  };
}
