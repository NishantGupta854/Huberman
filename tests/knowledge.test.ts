import assert from "node:assert/strict";
import { test } from "node:test";
import raw from "../data/huberman.json";
import { findIssues, linkBothWays, mergeKnowledge } from "../lib/knowledge/merge";
import { computeLayout } from "../lib/layout";
import { knowledgeSchema } from "../lib/schema";
import { buildIndex, searchNodes } from "../lib/search";
import { clipUrl, formatTimestamp } from "../lib/youtube";

const knowledge = knowledgeSchema.parse(raw);
const index = buildIndex(knowledge);
const find = (q: string) => searchNodes(index, q).map((n) => n.id);

test("dataset has no broken references and every node has a source", () => {
  assert.deepEqual(findIssues(knowledge), []);
  for (const node of knowledge.nodes) assert.ok(node.episodes.length, `${node.id} has no episode`);
});

test("relationships in the dataset are already two-way", () => {
  const byId = new Map(knowledge.nodes.map((n) => [n.id, n]));
  for (const n of knowledge.nodes)
    for (const id of n.relatedNodes) assert.ok(byId.get(id)!.relatedNodes.includes(n.id), `${n.id} -> ${id}`);
});

test("every node is reachable through connected topics", () => {
  const byId = new Map(knowledge.nodes.map((n) => [n.id, n]));
  const seen = new Set(["sleep-quality"]);
  const queue = ["sleep-quality"];
  while (queue.length)
    for (const id of byId.get(queue.pop()!)!.relatedNodes) if (!seen.has(id)) queue.push(id), seen.add(id);
  assert.equal(seen.size, knowledge.nodes.length);
});

test("search finds the expected nodes", () => {
  assert.equal(find("cold plunge")[0], "cold-exposure");
  assert.ok(find("caffeine").includes("caffeine-cutoff"));
  assert.ok(find("caffeine").includes("delayed-caffeine"));
  assert.ok(find("sleep").includes("sleep-quality"));
  assert.equal(find("creat")[0], "creatine");
  assert.ok(find("spiegel").includes("self-hypnosis"));
  assert.deepEqual(find("zzzz"), []);
  assert.deepEqual(find("  "), []);
});

test("merge upserts, links back and reports bad references", () => {
  const extra = { ...knowledge.nodes[0], id: "new-node", relatedNodes: ["creatine"] };
  const merged = linkBothWays(mergeKnowledge(knowledge, { nodes: [extra] }));
  assert.equal(merged.nodes.length, knowledge.nodes.length + 1);
  assert.ok(merged.nodes.find((n) => n.id === "creatine")!.relatedNodes.includes("new-node"));
  const broken = mergeKnowledge(knowledge, { nodes: [{ ...extra, relatedNodes: ["nope"], category: "nope" }] });
  assert.equal(findIssues(broken).length, 2);
});

test("layout is finite and repeatable", () => {
  for (const d of [2, 3] as const) {
    const a = computeLayout(knowledge, d);
    assert.deepEqual([...a.positions], [...computeLayout(knowledge, d).positions]);
    for (const p of a.positions.values()) assert.ok(p.every(Number.isFinite));
  }
});

test("clip links carry the timestamp", () => {
  assert.equal(clipUrl("h2aWYjSA1Jc", 910), "https://www.youtube.com/watch?v=h2aWYjSA1Jc&t=910s");
  assert.equal(formatTimestamp(910), "15:10");
  assert.equal(formatTimestamp(3905), "1:05:05");
});
