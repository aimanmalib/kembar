// What an operation did, in one word the interface can show ("Archive undone").
// The words themselves are in ui.json (`history.names`), under these keys.
import type { NotePatch, Op } from './ops.ts';
import type ui from '../data/ui.json';

export type OpName = keyof (typeof ui)['history']['names'];

function patchName(after: NotePatch): OpName {
  // Archive and trash also unpin, so they are looked at before the pin.
  if ('trashedAt' in after) return after.trashedAt ? 'trash' : 'restore';
  if ('archived' in after) return after.archived ? 'archive' : 'unarchive';
  if ('title' in after || 'body' in after || 'images' in after) return 'edit';
  if ('pinned' in after) return after.pinned ? 'pin' : 'unpin';
  if ('color' in after) return 'color';
  if ('labelIds' in after) return 'labels';
  if ('reminder' in after || 'repeat' in after) return 'reminder';
  return 'order' in after ? 'move' : 'other';
}

export function opName(op: Op): OpName {
  switch (op.type) {
    case 'create':
      return 'create';
    case 'delete':
      return 'other';
    case 'labels':
      return 'labels';
    case 'update':
      return patchName(op.after);
    case 'batch': {
      const names = new Set(op.ops.map(opName));
      return names.size === 1 ? [...names][0]! : 'other';
    }
  }
}
