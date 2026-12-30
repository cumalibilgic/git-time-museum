import { realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { AppError } from '../errors.ts';

export function isInside(root: string, target: string): boolean {
  const path = relative(root, target);
  return path === '' || (!isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`));
}

/**
 * Decides which directories may be read. Paths are compared after every symlink
 * and `..` segment has been resolved, so neither can lead outside a root.
 */
export class DirectoryPolicy {
  readonly roots: readonly string[];

  private constructor(roots: readonly string[]) {
    this.roots = roots;
  }

  static async create(directories: readonly string[]): Promise<DirectoryPolicy> {
    const roots = new Set<string>();
    for (const directory of directories) {
      const path = await realpath(resolve(directory)).catch(() => null);
      if (path === null || !(await stat(path)).isDirectory()) {
        throw new Error(`Allowed directory does not exist: ${directory}`);
      }
      roots.add(path);
    }
    return new DirectoryPolicy([...roots]);
  }

  /** Returns the real path, or throws when it is not covered by an allowed root. */
  async authorize(path: string): Promise<string> {
    if (this.roots.length === 0) {
      throw new AppError(
        403,
        'NO_ALLOWED_DIRECTORY',
        'No local directory has been allowed yet.',
        'Restart the server with --repo <path> or --allow <directory>.',
      );
    }
    if (path.includes('\0') || !isAbsolute(path)) {
      throw new AppError(400, 'INVALID_PATH', 'Enter an absolute path to a local repository.');
    }
    const denied = new AppError(
      403,
      'DIRECTORY_NOT_ALLOWED',
      'This directory is outside the directories you allowed.',
      'Restart the server with --allow <directory> to grant access.',
    );
    // Check the textual path first so that the answer never reveals whether
    // something exists outside the allowed roots.
    const real = await realpath(path).catch(() => null);
    if (real === null) {
      const text = resolve(path);
      if (!this.roots.some((root) => isInside(root, text))) throw denied;
      throw new AppError(404, 'PATH_NOT_FOUND', 'This directory does not exist.');
    }
    if (!this.roots.some((root) => isInside(root, real))) throw denied;
    return real;
  }
}
