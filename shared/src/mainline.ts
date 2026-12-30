export interface CommitNode {
  readonly id: string;
  readonly parents: readonly string[];
}

export interface Mainline<T extends CommitNode> {
  /** Oldest first. */
  readonly commits: T[];
  /** First parent that was not available, or null when the root was reached. */
  readonly missingParent: string | null;
}

/**
 * Walks first parents from `headId`. Only the parent links decide the order:
 * commit dates can be wrong, equal or rewritten and are deliberately ignored.
 */
export function walkMainline<T extends CommitNode>(
  commits: Iterable<T>,
  headId: string,
  limit = Number.POSITIVE_INFINITY,
): Mainline<T> {
  const byId = new Map<string, T>();
  for (const commit of commits) byId.set(commit.id, commit);

  const result: T[] = [];
  const visited = new Set<string>();
  let next: string | undefined = headId;
  while (next !== undefined && result.length < limit) {
    const commit = byId.get(next);
    if (!commit) break;
    if (visited.has(next)) throw new Error(`Commit graph contains a cycle at ${next}`);
    visited.add(next);
    result.push(commit);
    next = commit.parents[0];
  }
  return { commits: result.reverse(), missingParent: next ?? null };
}
