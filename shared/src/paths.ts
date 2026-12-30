/** Helpers for repository paths. Git always reports `/` separators. */

export const ROOT_FOLDER = '';

export function folderOf(path: string): string {
  const index = path.lastIndexOf('/');
  return index === -1 ? ROOT_FOLDER : path.slice(0, index);
}

export function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/** All ancestor folders from the root (inclusive) down to `folder` itself. */
export function folderChain(folder: string): string[] {
  const chain = [ROOT_FOLDER];
  if (folder === ROOT_FOLDER) return chain;
  let index = folder.indexOf('/');
  while (index !== -1) {
    chain.push(folder.slice(0, index));
    index = folder.indexOf('/', index + 1);
  }
  chain.push(folder);
  return chain;
}

/** Locale-independent ordering, so that layouts are identical on every machine. */
export function comparePaths(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export interface FolderNode {
  readonly path: string;
  readonly name: string;
  readonly folders: FolderNode[];
  readonly files: string[];
}

/** Builds a sorted folder tree from a flat list of file paths. */
export function buildFolderTree(files: Iterable<string>): FolderNode {
  const root: FolderNode = { path: ROOT_FOLDER, name: '', folders: [], files: [] };
  const nodes = new Map<string, FolderNode>([[ROOT_FOLDER, root]]);

  const ensure = (folder: string): FolderNode => {
    const known = nodes.get(folder);
    if (known) return known;
    const node: FolderNode = { path: folder, name: baseName(folder), folders: [], files: [] };
    nodes.set(folder, node);
    ensure(folderOf(folder)).folders.push(node);
    return node;
  };

  for (const file of files) ensure(folderOf(file)).files.push(file);
  for (const node of nodes.values()) {
    node.folders.sort((a, b) => comparePaths(a.path, b.path));
    node.files.sort(comparePaths);
  }
  return root;
}
