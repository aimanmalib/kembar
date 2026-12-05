// Loads notes once: IndexedDB when available, otherwise the seed in memory
// (status "memory"; the banner for that state arrives with C05 in P1c).
import { useCallback, useEffect, useRef, useState } from 'react';
import seedJson from '../data/seed.json';
import { materialize, type Seed } from '../data/seed.ts';
import { idbTarget, openKembarDb } from './db.ts';
import type { SeedTarget, Snapshot } from './model.ts';
import { loadOrSeed, resetDemo } from './seeding.ts';

const seed = seedJson as Seed;

export type LoadStatus = 'loading' | 'ready' | 'memory';

export function useNotes() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const target = useRef<SeedTarget | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const t = idbTarget(await openKembarDb());
        const data = await loadOrSeed(t, seed, new Date());
        if (!live) return;
        target.current = t;
        setSnapshot(data);
        setStatus('ready');
      } catch {
        if (!live) return;
        setSnapshot(materialize(seed, new Date()));
        setStatus('memory');
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const reset = useCallback(async () => {
    const data = target.current ? await resetDemo(target.current, seed, new Date()) : materialize(seed, new Date());
    setSnapshot(data);
  }, []);

  return { snapshot, status, reset };
}
