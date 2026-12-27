import type { Knowledge, KnowledgeNode } from "./schema";

const words = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]+/g) ?? [];

type Field = { weight: number; words: string[] };
export type SearchIndex = { node: KnowledgeNode; primary: Field[]; episodes: Field[] }[];

export function buildIndex(k: Knowledge): SearchIndex {
  const categories = new Map(k.categories.map((c) => [c.id, c.label]));
  return k.nodes.map((node) => ({
    node,
    primary: [
      { weight: 10, words: words(node.label) },
      { weight: 6, words: words(node.keywords.join(" ")) },
      { weight: 3, words: words(`${categories.get(node.category)} ${node.kind}`) },
      { weight: 2, words: words(`${node.summary} ${node.actionableProtocol}`) },
    ],
    episodes: [
      {
        weight: 1,
        words: words(node.episodes.map((c) => `${k.episodes[c.episodeId].title} ${c.chapter} ${c.clipSummary}`).join(" ")),
      },
    ],
  }));
}

function score(fields: Field[], terms: string[]) {
  let total = 0;
  for (const term of terms) {
    const best = Math.max(
      0,
      ...fields.map((f) => {
        if (f.words.includes(term)) return f.weight * 1.5;
        return f.words.some((w) => w.startsWith(term)) ? f.weight : 0;
      }),
    );
    if (!best) return 0; // every term has to match somewhere
    total += best;
  }
  return total;
}

/** Best matches first. Episode text is only searched when the nodes themselves have no match. */
export function searchNodes(index: SearchIndex, query: string): KnowledgeNode[] {
  const terms = words(query);
  if (!terms.length) return [];
  const rank = (pick: (entry: SearchIndex[number]) => Field[]) =>
    index
      .map((entry) => ({ node: entry.node, score: score(pick(entry), terms) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || a.node.label.localeCompare(b.node.label))
      .map((r) => r.node);
  const direct = rank((e) => e.primary);
  return direct.length ? direct : rank((e) => [...e.primary, ...e.episodes]);
}
