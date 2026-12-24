// The seed loads only into an empty database, never over a visitor's
// notes; "Reset demo" replaces everything with a fresh seed.
import { materialize, type Seed } from '../data/seed.ts';
import type { SeedTarget, Snapshot } from './model.ts';

export async function loadOrSeed(target: SeedTarget, seed: Seed, now: Date): Promise<Snapshot & { seeded: boolean }> {
  if (!(await target.isEmpty())) return { ...(await target.read()), seeded: false };
  const data = materialize(seed, now);
  await target.replaceAll(data);
  return { ...data, seeded: true };
}

export async function resetDemo(target: SeedTarget, seed: Seed, now: Date): Promise<Snapshot> {
  const data = materialize(seed, now);
  await target.replaceAll(data);
  return data;
}
