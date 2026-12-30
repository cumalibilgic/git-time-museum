export interface GitHubRepositoryRef {
  readonly owner: string;
  readonly repository: string;
}

const OWNER = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const REPOSITORY = /^[\w.-]{1,100}$/;

/**
 * Turns what people copy into a repository address: `owner/name`, an address
 * without `https://`, or the address of a file, branch or issue.
 */
export function completeGitHubUrl(input: string): string {
  const path = input
    .trim()
    .replace(/^(?:https:\/\/)?(?:www\.)?github\.com\//i, '')
    .replace(/[?#].*$/, '');
  if (path.includes(':')) return input.trim();
  return `https://github.com/${path.split('/').slice(0, 2).join('/')}`;
}

/**
 * Accepts `https://github.com/owner/repository` with an optional `.git` suffix
 * or trailing slash. Everything else is rejected, so user input can never select
 * the host, port or credentials of an outgoing request.
 */
export function parseGitHubUrl(input: string): GitHubRepositoryRef | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.host !== 'github.com' && url.host !== 'www.github.com') return null;
  if (url.username || url.password || url.search || url.hash) return null;

  const segments = url.pathname.replace(/^\//, '').replace(/\/$/, '').split('/');
  if (segments.length !== 2) return null;
  const owner = segments[0] ?? '';
  const repository = (segments[1] ?? '').replace(/\.git$/, '');
  if (!OWNER.test(owner) || !REPOSITORY.test(repository)) return null;
  if (repository === '.' || repository === '..') return null;
  return { owner, repository };
}
