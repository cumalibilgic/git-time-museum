import { spawn } from 'node:child_process';
import { devNull } from 'node:os';
import { AppError } from '../errors.ts';

const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
const TIMEOUT_MS = 120_000;

/** Repository configuration must not be able to start programs or use the network. */
const HARDENING = [
  '--no-pager',
  '--literal-pathspecs',
  '-c',
  `core.hooksPath=${devNull}`,
  '-c',
  'core.fsmonitor=false',
  '-c',
  'log.showSignature=false',
  '-c',
  'log.showRoot=true',
  '-c',
  'protocol.allow=never',
];

export function gitEnvironment(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  // Inherited GIT_* variables could silently redirect us to another repository.
  const clean = Object.fromEntries(
    Object.entries(env).filter(([key]) => !key.toUpperCase().startsWith('GIT_')),
  );
  return {
    ...clean,
    GIT_NO_LAZY_FETCH: '1',
    GIT_NO_REPLACE_OBJECTS: '1',
    GIT_OPTIONAL_LOCKS: '0',
    GIT_TERMINAL_PROMPT: '0',
    LC_ALL: 'C',
  };
}

export class GitCommandError extends Error {
  readonly stderr: string;

  constructor(stderr: string) {
    super(`git failed: ${stderr.trim().split('\n')[0] ?? 'unknown error'}`);
    this.name = 'GitCommandError';
    this.stderr = stderr;
  }
}

/** Runs git with an argument array. No shell is involved at any point. */
export function runGit(directory: string, args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', [...HARDENING, '-C', directory, ...args], {
      env: gitEnvironment(),
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const output: Buffer[] = [];
    let size = 0;
    let stderr = '';
    let failure: Error | null = null;

    const abort = (error: Error): void => {
      failure ??= error;
      child.kill();
    };
    const timer = setTimeout(() => {
      abort(
        new AppError(
          504,
          'GIT_TIMEOUT',
          'Git took too long to read this history.',
          'Try again with fewer commits.',
        ),
      );
    }, TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_OUTPUT_BYTES) {
        abort(
          new AppError(
            413,
            'HISTORY_TOO_LARGE',
            'This history is too large to load at once.',
            'Try again with fewer commits.',
          ),
        );
        return;
      }
      output.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 8192) stderr += chunk.toString('utf8');
    });
    child.on('error', (error: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      reject(
        error.code === 'ENOENT'
          ? new AppError(500, 'GIT_NOT_FOUND', 'Git is not installed or not on the PATH.')
          : error,
      );
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (failure) reject(failure);
      else if (code !== 0) reject(new GitCommandError(stderr));
      else resolve(Buffer.concat(output).toString('utf8'));
    });
  });
}
