// Weighted parity score (PRD §6.3 footnote, K11).
// An item is COUNTED only when it has a reference capture; an item PASSES only
// when it is counted, marked pass, and has both an e2e test and our screenshot.
// Categories checked against the spec (config bukti "spec", ADR 0018) count
// every item and pass on status alone.
// Category ratio = passed item weight / counted item weight. Overall percent =
// category ratios weighted by category weight, over categories that have at
// least one counted item. `coverage` reports how much category weight that is,
// so a high percent on a thin base is visible. See docs/decisions/0003.

import type { CategoryId, ParityConfig, ParityDoc, ParityItem } from './schema.ts';

export interface CategoryScore {
  id: CategoryId;
  name: string;
  weight: number;
  items: number;
  counted: number;
  passed: number;
  countedWeight: number;
  passedWeight: number;
  /** passedWeight / countedWeight, or null when nothing is counted. */
  ratio: number | null;
}

export interface ParityScore {
  categories: CategoryScore[];
  /** Weighted parity in percent over counted categories (0–100), null when nothing is counted. */
  percent: number | null;
  /** Share of total category weight that has counted items (0–100). */
  coverage: number;
  items: number;
  counted: number;
  passed: number;
  /** Items marked pass whose evidence is incomplete (not scored as pass). */
  unproven: string[];
}

const isSpec = (item: ParityItem, config?: ParityConfig): boolean => config?.categories[item.kategori]?.bukti === 'spec';

export function isCounted(item: ParityItem, config?: ParityConfig): boolean {
  return isSpec(item, config) || item.bukti.rujukan.length > 0;
}

export function hasFullEvidence(item: ParityItem): boolean {
  return item.bukti.e2e.length > 0 && item.bukti.kita.length > 0 && item.bukti.rujukan.length > 0;
}

export function isPassed(item: ParityItem, config?: ParityConfig): boolean {
  if (isSpec(item, config)) return item.status === 'pass';
  return item.status === 'pass' && hasFullEvidence(item);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function score(doc: ParityDoc, config: ParityConfig): ParityScore {
  const categories: CategoryScore[] = Object.entries(config.categories).map(([id, c]) => {
    const items = doc.item.filter((i) => i.kategori === id);
    const counted = items.filter((i) => isCounted(i, config));
    const passed = counted.filter((i) => isPassed(i, config));
    const countedWeight = counted.reduce((sum, i) => sum + i.berat, 0);
    const passedWeight = passed.reduce((sum, i) => sum + i.berat, 0);
    return {
      id,
      name: c.name,
      weight: c.weight,
      items: items.length,
      counted: counted.length,
      passed: passed.length,
      countedWeight,
      passedWeight,
      ratio: countedWeight > 0 ? passedWeight / countedWeight : null,
    };
  });

  const totalWeight = categories.reduce((sum, c) => sum + c.weight, 0);
  const measured = categories.filter((c) => c.ratio !== null);
  const measuredWeight = measured.reduce((sum, c) => sum + c.weight, 0);
  const weighted = measured.reduce((sum, c) => sum + c.weight * (c.ratio ?? 0), 0);

  return {
    categories,
    percent: measuredWeight > 0 ? round1((weighted / measuredWeight) * 100) : null,
    coverage: totalWeight > 0 ? round1((measuredWeight / totalWeight) * 100) : 0,
    items: doc.item.length,
    counted: doc.item.filter((i) => isCounted(i, config)).length,
    passed: doc.item.filter((i) => isPassed(i, config)).length,
    unproven: doc.item.filter((i) => i.status === 'pass' && !isSpec(i, config) && !hasFullEvidence(i)).map((i) => i.id),
  };
}
