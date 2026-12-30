import { readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { LocalRepositoryEntry } from '@git-time-museum/shared';

const MAX_DEPTH = 3;
const MAX_REPOSITORIES = 200;
const MAX_DIRECTORIES = 5000;

/** Lists repositories below the allowed roots. Symbolic links are not followed. */
export async function discoverRepositories(
  roots: readonly string[],
): Promise<LocalRepositoryEntry[]> {
  const found = new Map<string, LocalRepositoryEntry>();
  let level = roots.map((path) => path);
  let visited = 0;
  for (let depth = 0; depth <= MAX_DEPTH && level.length > 0; depth += 1) {
    const children: string[] = [];
    for (const directory of level) {
      if (found.size >= MAX_REPOSITORIES || visited >= MAX_DIRECTORIES) break;
      visited += 1;
      // Unreadable folders are expected below a broad root and simply not listed.
      const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);
      if (entries.some((entry) => entry.name === '.git')) {
        found.set(directory, { name: basename(directory), path: directory });
        continue;
      }
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
        children.push(join(directory, entry.name));
      }
    }
    level = children;
  }
  return [...found.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
}
