import type { Knowledge, KnowledgePatch } from "../schema";

/** Upserts a patch by id, so a later source can add records or replace earlier ones. */
export function mergeKnowledge(base: Knowledge, patch: KnowledgePatch): Knowledge {
  const upsert = <T extends { id: string }>(current: T[], incoming: T[] = []) => {
    const byId = new Map(current.map((item) => [item.id, item]));
    for (const item of incoming) byId.set(item.id, item);
    return [...byId.values()];
  };
  return {
    version: base.version,
    categories: upsert(base.categories, patch.categories),
    episodes: { ...base.episodes, ...patch.episodes },
    nodes: upsert(base.nodes, patch.nodes),
  };
}

/** Lists broken references. An empty array means the graph is consistent. */
export function findIssues(k: Knowledge): string[] {
  const issues: string[] = [];
  const nodeIds = new Set<string>();
  const categoryIds = new Set(k.categories.map((c) => c.id));

  for (const node of k.nodes) {
    if (nodeIds.has(node.id)) issues.push(`Duplicate node id "${node.id}"`);
    nodeIds.add(node.id);
  }
  for (const node of k.nodes) {
    if (!categoryIds.has(node.category)) issues.push(`${node.id}: unknown category "${node.category}"`);
    for (const id of node.relatedNodes) {
      if (id === node.id) issues.push(`${node.id}: links to itself`);
      else if (!nodeIds.has(id)) issues.push(`${node.id}: unknown related node "${id}"`);
    }
    for (const clip of node.episodes) {
      const episode = Object.hasOwn(k.episodes, clip.episodeId) ? k.episodes[clip.episodeId] : undefined;
      if (!episode) issues.push(`${node.id}: unknown episode "${clip.episodeId}"`);
      else if (clip.startSeconds >= episode.durationSeconds)
        issues.push(`${node.id}: clip starts after "${clip.episodeId}" ends`);
    }
  }
  return issues;
}

/** Makes every relationship two-way, so a new node only has to declare its own links. */
export function linkBothWays(k: Knowledge): Knowledge {
  const related = new Map(k.nodes.map((n) => [n.id, new Set(n.relatedNodes)]));
  for (const node of k.nodes) for (const id of node.relatedNodes) related.get(id)?.add(node.id);
  return { ...k, nodes: k.nodes.map((n) => ({ ...n, relatedNodes: [...related.get(n.id)!] })) };
}
