import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { knowledgePatchSchema, type KnowledgePatch } from "../schema";

/**
 * A place knowledge can come from. To plug in a CMS, database or transcript
 * pipeline, implement this and add it to `extraSources`.
 */
export interface KnowledgeSource {
  name: string;
  /** Resolves to null when the source is not configured or has nothing yet. */
  load(): Promise<KnowledgePatch | null>;
}

const INGESTED_FILE = path.join(process.cwd(), "data", "ingested.json");

/** Records accepted by POST /api/ingest. */
export const ingestedFileSource: KnowledgeSource = {
  name: "ingested file",
  async load() {
    try {
      return knowledgePatchSchema.parse(JSON.parse(await readFile(INGESTED_FILE, "utf8")));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },
};

/** A remote JSON document, enabled by KNOWLEDGE_SOURCE_URL. */
export const remoteJsonSource: KnowledgeSource = {
  name: "remote JSON",
  async load() {
    const url = process.env.KNOWLEDGE_SOURCE_URL;
    if (!url) return null;
    const response = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return knowledgePatchSchema.parse(await response.json());
  },
};

/** Applied in order on top of data/huberman.json. */
export const extraSources: KnowledgeSource[] = [remoteJsonSource, ingestedFileSource];

export async function saveIngested(patch: KnowledgePatch) {
  await mkdir(path.dirname(INGESTED_FILE), { recursive: true });
  // Write then rename, so a reader never sees a half-written file.
  const temp = `${INGESTED_FILE}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(patch, null, 2));
  await rename(temp, INGESTED_FILE);
}
