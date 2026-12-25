// C04 (small, meaningful commits) measured from git (ADR 0031). A commit is
// small when it changes at most `maxLines` hand-written lines, and meaningful
// when its subject has at least `minSubjectWords` words. Pure functions; cli.ts
// (report) and saiz.ts (refusal) run git.

export interface CommitRules {
  /** ISO time the measured work starts; null = everything after the root commit. */
  since: string | null;
  maxLines: number;
  minSubjectWords: number;
  /** Path prefixes of generated files, left out of the line count. */
  generated: string[];
}

export interface CommitSize {
  sha: string;
  date: string;
  subject: string;
  /** Lines added + removed in hand-written files. */
  lines: number;
}

export interface CommitMeasure {
  since: string | null;
  maxLines: number;
  measured: number;
  small: number;
  meaningful: number;
  medianLines: number;
  largest: { sha: string; lines: number } | null;
  /** Commits over the limit, oldest first. */
  over: { sha: string; lines: number }[];
}

/** `git log` arguments whose output parseSizes reads. */
export const SIZE_LOG_ARGS = ['log', '--reverse', '--no-merges', '--no-renames', '--numstat', '--format=%x01%H%x09%cI%x09%P%x09%s'];

/** `git diff` arguments for the size of the commit about to be made. */
export const STAGED_ARGS = ['diff', '--cached', '--no-renames', '--numstat'];

/** Lines added + removed in hand-written files, from `--numstat` rows. */
export function handWritten(rows: string[], generated: string[]): number {
  let lines = 0;
  for (const row of rows) {
    const [added, removed, path] = row.split('\t');
    if (path === undefined || generated.some((g) => path.startsWith(g))) continue;
    // Binary files print "-" and have no lines.
    lines += (Number(added) || 0) + (Number(removed) || 0);
  }
  return lines;
}

/** The commits in scope. The root commit is a generated scaffold, so it is never measured. */
export function parseSizes(log: string, rules: CommitRules): CommitSize[] {
  const from = rules.since === null ? -Infinity : Date.parse(rules.since);
  const out: CommitSize[] = [];
  for (const block of log.split('\x01').slice(1)) {
    const [head = '', ...stat] = block.split('\n');
    const [sha = '', date = '', parents = '', ...subject] = head.split('\t');
    if (parents === '' || Date.parse(date) < from) continue;
    out.push({ sha: sha.slice(0, 7), date, subject: subject.join('\t'), lines: handWritten(stat, rules.generated) });
  }
  return out;
}

const words = (subject: string): number => subject.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

export function measureCommits(commits: CommitSize[], rules: CommitRules): CommitMeasure {
  const sorted = commits.map((c) => c.lines).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length === 0 ? 0 : sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  const over = commits.filter((c) => c.lines > rules.maxLines).map(({ sha, lines }) => ({ sha, lines }));
  const largest = commits.reduce<CommitSize | null>((m, c) => (m === null || c.lines > m.lines ? c : m), null);
  return {
    since: rules.since,
    maxLines: rules.maxLines,
    measured: commits.length,
    small: commits.length - over.length,
    meaningful: commits.filter((c) => words(c.subject) >= rules.minSubjectWords).length,
    medianLines: median,
    largest: largest && { sha: largest.sha, lines: largest.lines },
    over,
  };
}

/** C04 holds only when every measured commit is small and meaningful; null when nothing was measured. */
export function commitsHold(m: CommitMeasure | null): boolean | null {
  if (m === null || m.measured === 0) return null;
  return m.small === m.measured && m.meaningful === m.measured;
}
