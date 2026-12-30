/** Limits shared by the analysers and the user interface. */
export const LIMITS = {
  /** Mainline commits loaded for a local repository by default. */
  localDefaultCommits: 1000,
  localMaxCommits: 10_000,
  /** Every GitHub commit costs at least one API request. */
  githubDefaultCommitsAnonymous: 30,
  githubDefaultCommitsWithToken: 200,
  githubMaxCommits: 1000,
  githubMaxBranches: 300,
  /** GitHub never lists more than this many files for one commit. */
  githubMaxFilesPerCommit: 3000,
} as const;

export function clampCommitLimit(
  requested: number | undefined,
  fallback: number,
  maximum: number,
): number {
  if (requested === undefined || !Number.isFinite(requested)) return fallback;
  return Math.min(maximum, Math.max(1, Math.floor(requested)));
}
