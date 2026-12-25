// Each build keeps its files in one cache, named after the build.
const PREFIX = 'build-';

export const copyName = (version: string) => `${PREFIX}${version}`;

/** Deletes the copies of every build except `keep`. */
export async function dropCopies(keep?: string): Promise<void> {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== keep).map((name) => caches.delete(name)));
}
