// Parity checklist schema (ADR 0003) and its validator.
// Pure functions only: callers read JSON from disk and pass plain objects in.

export type CategoryId = string;

export interface CategoryConfig {
  name: string;
  weight: number;
  /**
   * What an item is checked against. "capture" (default): a reference capture of
   * the target, so items without one are not counted. "spec": the written criterion
   * itself (code quality has no target capture), so every item counts and passes
   * on its measured status alone. See docs/decisions/0018.
   */
  bukti?: 'capture' | 'spec';
}

export interface ViewportConfig {
  width: number;
  height: number;
  dpr: number;
  label: string;
}

export interface ParityConfig {
  /** File name (next to config.json) of the default parity document. */
  doc?: string;
  categories: Record<CategoryId, CategoryConfig>;
  viewports: Record<string, ViewportConfig>;
  statuses: string[];
  defaultState: string;
  board: { title: string; colors: Record<string, string> };
}

/** Evidence for one item. Empty string / empty list = not collected yet. */
export interface Evidence {
  /** Playwright test title(s) that prove the behaviour. */
  e2e: string[];
  /** Screenshot(s) of our clone, relative to laporan/kita/. */
  kita: string[];
  /** Reference capture ID(s) (e.g. D07). Never a path: the captures stay out of git. */
  rujukan: string[];
}

export interface ParityItem {
  id: string;
  kategori: CategoryId;
  /** Weight of the item inside its category (default 1). */
  berat: number;
  keterangan: string;
  /** Viewport keys from config.viewports. */
  viewport: string[];
  /** UI states to capture; defaults to [config.defaultState]. */
  keadaan?: string[];
  status: string;
  bukti: Evidence;
  /** Gate measures that decide the status (e.g. C01), read by `npm run laporan`. */
  ukur?: string[];
}

export interface ParityDoc {
  versi: number;
  sumber: string;
  item: ParityItem[];
}

const ID_RE = /^([A-Z])(\d{2})$/;

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

/** Returns a list of human-readable problems; empty list = valid. */
export function validate(doc: unknown, config: ParityConfig): string[] {
  const errors: string[] = [];
  if (typeof doc !== 'object' || doc === null) return ['document is not an object'];
  const d = doc as Partial<ParityDoc>;
  if (typeof d.versi !== 'number') errors.push('versi must be a number');
  if (typeof d.sumber !== 'string' || d.sumber.trim() === '') errors.push('sumber must be a non-empty string');
  if (!Array.isArray(d.item)) return [...errors, 'item must be an array'];

  const seen = new Set<string>();
  d.item.forEach((raw, index) => {
    const where = `item[${index}]`;
    if (typeof raw !== 'object' || raw === null) {
      errors.push(`${where} is not an object`);
      return;
    }
    const item = raw as Partial<ParityItem>;
    const id = typeof item.id === 'string' ? item.id : '';
    const label = id ? `${where} (${id})` : where;
    const match = ID_RE.exec(id);
    if (!match) errors.push(`${label}: id must look like V01`);
    else if (match[1] !== item.kategori) errors.push(`${label}: id prefix does not match kategori ${String(item.kategori)}`);
    if (id && seen.has(id)) errors.push(`${label}: duplicate id`);
    seen.add(id);
    if (typeof item.kategori !== 'string' || !(item.kategori in config.categories)) {
      errors.push(`${label}: unknown kategori ${String(item.kategori)}`);
    }
    if (typeof item.berat !== 'number' || !(item.berat > 0)) errors.push(`${label}: berat must be > 0`);
    if (typeof item.keterangan !== 'string' || item.keterangan.trim() === '') {
      errors.push(`${label}: keterangan must be a non-empty string`);
    }
    if (!isStringList(item.viewport) || item.viewport.length === 0) {
      errors.push(`${label}: viewport must be a non-empty list`);
    } else {
      for (const v of item.viewport) if (!(v in config.viewports)) errors.push(`${label}: unknown viewport ${v}`);
    }
    if (item.keadaan !== undefined && (!isStringList(item.keadaan) || item.keadaan.length === 0)) {
      errors.push(`${label}: keadaan must be a non-empty list when present`);
    }
    if (item.ukur !== undefined && (!isStringList(item.ukur) || item.ukur.length === 0)) {
      errors.push(`${label}: ukur must be a non-empty list when present`);
    }
    if (typeof item.status !== 'string' || !config.statuses.includes(item.status)) {
      errors.push(`${label}: status must be one of ${config.statuses.join(', ')}`);
    }
    const b = item.bukti;
    if (typeof b !== 'object' || b === null) {
      errors.push(`${label}: bukti missing`);
    } else {
      for (const key of ['e2e', 'kita', 'rujukan'] as const) {
        if (!isStringList(b[key])) errors.push(`${label}: bukti.${key} must be a list of strings`);
      }
      if (isStringList(b.rujukan) && b.rujukan.some((r) => r.includes('/') || r.includes('\\'))) {
        errors.push(`${label}: bukti.rujukan holds capture IDs, not paths (clean room: captures stay out of git)`);
      }
    }
  });
  return errors;
}

/** States to capture for an item. */
export function statesOf(item: ParityItem, config: ParityConfig): string[] {
  return item.keadaan && item.keadaan.length > 0 ? item.keadaan : [config.defaultState];
}
