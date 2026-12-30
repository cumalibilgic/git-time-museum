export interface GitHubRepositoryRef {
  readonly owner: string;
  readonly repository: string;
}

const OWNER = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const REPOSITORY = /^[\w.-]{1,100}$/;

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
