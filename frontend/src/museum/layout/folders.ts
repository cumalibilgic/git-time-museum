import { baseName, comparePaths, folderChain, folderOf } from '@git-time-museum/shared';

/** A folder that receives its own hall. */
export interface HallFolder {
  readonly path: string;
  readonly title: string;
  readonly parent: string | null;
  readonly children: string[];
}

export interface FolderSelection {
  readonly halls: ReadonlyMap<string, HallFolder>;
  /** Folders without their own hall; their files are shown by the closest ancestor. */
  readonly mergedFolders: number;
  hallFor(folder: string): string;
}

/**
 * Chooses the halls for every folder that ever existed in the loaded history.
 * Chains such as `src/main/java` that never hold a file of their own become a
 * single hall. Folders closest to the root win when there are too many.
 */
export function selectFolders(paths: Iterable<string>, maxHalls: number): FolderSelection {
  const withFiles = new Set<string>();
  for (const path of paths) withFiles.add(folderOf(path));

  const children = new Map<string, Set<string>>([['', new Set()]]);
  for (const folder of withFiles) {
    const chain = folderChain(folder);
    chain.forEach((path, index) => {
      if (!children.has(path)) children.set(path, new Set());
      if (index > 0) children.get(chain[index - 1] as string)?.add(path);
    });
  }

  const isPassage = (folder: string): boolean =>
    folder !== '' && !withFiles.has(folder) && children.get(folder)?.size === 1;

  const candidates = [...children.keys()]
    .filter((folder) => !isPassage(folder))
    .sort((a, b) => a.split('/').length - b.split('/').length || comparePaths(a, b));
  // Keep the root first: `''.split('/')` has the same length as a top-level folder.
  candidates.sort((a, b) => Number(b === '') - Number(a === ''));
  const chosen = new Set(candidates.slice(0, Math.max(1, maxHalls)));

  const nearest = (folder: string): string => {
    let current = folder;
    while (!chosen.has(current)) current = folderOf(current);
    return current;
  };

  const halls = new Map<string, HallFolder>();
  for (const path of [...chosen].sort(comparePaths)) {
    const parent = path === '' ? null : nearest(folderOf(path));
    const title =
      path === '' ? '' : parent === '' || parent === null ? path : path.slice(parent.length + 1);
    halls.set(path, { path, title: title || baseName(path), parent, children: [] });
    if (parent !== null) halls.get(parent)?.children.push(path);
  }
  return { halls, mergedFolders: candidates.length - chosen.size, hallFor: nearest };
}
