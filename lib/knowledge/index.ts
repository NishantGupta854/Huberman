import "server-only";
import raw from "@/data/huberman.json";
import { knowledgeSchema, type Knowledge, type KnowledgePatch } from "../schema";
import { findIssues, linkBothWays, mergeKnowledge } from "./merge";
import { extraSources, ingestedFileSource, saveIngested } from "./sources";

const base = knowledgeSchema.parse(raw);

/** Loads the built-in dataset plus every configured source. A broken source is skipped, never fatal. */
export async function loadKnowledge(): Promise<Knowledge> {
  let knowledge = base;
  for (const source of extraSources) {
    try {
      const patch = await source.load();
      if (!patch) continue;
      const merged = mergeKnowledge(knowledge, patch);
      const issues = findIssues(merged);
      if (issues.length) throw new Error(issues.slice(0, 5).join("; "));
      knowledge = merged;
    } catch (error) {
      console.error(`[knowledge] Skipped source "${source.name}":`, error);
    }
  }
  return linkBothWays(knowledge);
}

let queue: Promise<unknown> = Promise.resolve();

/** Validates and stores new records. Returns the problems found, or an empty array on success. */
export function ingest(patch: KnowledgePatch): Promise<string[]> {
  // One write at a time, so parallel requests cannot overwrite each other's records.
  const run = queue.then(async () => {
    const issues = findIssues(mergeKnowledge(await loadKnowledge(), patch));
    if (issues.length) return issues;
    const existing = (await ingestedFileSource.load()) ?? {};
    const empty: Knowledge = { version: 1, categories: [], episodes: {}, nodes: [] };
    await saveIngested(mergeKnowledge(mergeKnowledge(empty, existing), patch));
    return [];
  });
  queue = run.catch(() => undefined);
  return run;
}
