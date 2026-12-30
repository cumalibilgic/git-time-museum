import { readFile, realpath } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { AppError } from '../errors.ts';
import type { DirectoryPolicy } from '../security/directoryPolicy.ts';
import { GitCommandError, runGit } from './runGit.ts';

export interface LocalRepository {
  readonly name: string;
  readonly directory: string;
  /** Object storage shared by all worktrees; identifies the repository. */
  readonly gitDirectory: string;
}

function explainGitFailure(error: unknown): never {
  if (error instanceof GitCommandError) {
    if (error.stderr.includes('dubious ownership')) {
      throw new AppError(
        403,
        'DUBIOUS_OWNERSHIP',
        'Git refuses to read this repository because another user owns it.',
        'Add it to safe.directory in your global Git configuration if you trust it.',
      );
    }
    throw new AppError(422, 'NOT_A_REPOSITORY', 'This directory is not a Git repository.');
  }
  throw error;
}

/** Objects may be borrowed from other repositories; those need permission too. */
async function authorizeAlternates(gitDirectory: string, policy: DirectoryPolicy): Promise<void> {
  const objects = join(gitDirectory, 'objects');
  const list = await readFile(join(objects, 'info', 'alternates'), 'utf8').catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return '';
      throw error;
    },
  );
  for (const line of list.split('\n')) {
    if (line.trim() !== '' && !line.startsWith('#')) {
      await policy.authorize(resolve(objects, line.trim()));
    }
  }
}

/**
 * Resolves a user supplied path to a repository. A `.git` file, a linked
 * worktree or a parent directory can all point somewhere else, therefore the
 * location Git finally uses is authorised as well.
 */
export async function openRepository(
  path: string,
  policy: DirectoryPolicy,
): Promise<LocalRepository> {
  const directory = await policy.authorize(path);
  const output = await runGit(directory, [
    'rev-parse',
    '--absolute-git-dir',
    '--git-common-dir',
  ]).catch(explainGitFailure);
  const [gitPath = '', commonPath = ''] = output.trimEnd().split('\n');

  await policy.authorize(gitPath);
  const gitDirectory = await policy.authorize(await realpath(resolve(directory, commonPath)));
  await authorizeAlternates(gitDirectory, policy);

  const name = basename(gitDirectory) === '.git' ? basename(dirname(gitDirectory)) : basename(gitDirectory);
  return { name: name.replace(/\.git$/, ''), directory, gitDirectory };
}
