import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/i, "Use letters, digits and hyphens only");

export const categorySchema = z.object({
  id: slug,
  label: z.string().min(1),
  shortLabel: z.string().min(1),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
});

export const episodeSchema = z.object({
  title: z.string().min(1),
  /** Null for episodes released after the show stopped numbering them. */
  number: z.number().int().positive().nullable(),
  youtubeId: z.string().regex(/^[\w-]{11}$/, "Must be an 11-character YouTube video ID"),
  published: z.iso.date(),
  durationSeconds: z.number().int().positive(),
});

export const clipSchema = z.object({
  episodeId: slug,
  startSeconds: z.number().int().nonnegative(),
  /** The chapter name exactly as published. */
  chapter: z.string().min(1),
  clipSummary: z.string().min(1),
});

export const nodeSchema = z.object({
  id: slug,
  label: z.string().min(1).max(60),
  category: slug,
  kind: z.enum(["concept", "protocol", "supplement"]),
  /** True when the node belongs in an everyday routine. Drives the "Daily protocols" filter. */
  daily: z.boolean().default(false),
  /** Hubs render larger and always try to show their label. */
  hub: z.boolean().default(false),
  summary: z.string().min(1),
  scienceRationale: z.string().min(1),
  actionableProtocol: z.string().min(1),
  actionPlan: z.object({
    timing: z.string().min(1),
    dosage: z.string().min(1),
    frequency: z.string().min(1),
    steps: z.array(z.string().min(1)).min(1),
  }),
  caution: z.string().optional(),
  keywords: z.array(z.string()).default([]),
  episodes: z.array(clipSchema),
  relatedNodes: z.array(slug),
});

export const knowledgeSchema = z.object({
  version: z.number().default(1),
  categories: z.array(categorySchema),
  episodes: z.record(slug, episodeSchema),
  nodes: z.array(nodeSchema),
});

/** What an extra source may contribute. Every part is optional. */
export const knowledgePatchSchema = knowledgeSchema.partial();

export type Category = z.infer<typeof categorySchema>;
export type Episode = z.infer<typeof episodeSchema>;
export type Clip = z.infer<typeof clipSchema>;
export type KnowledgeNode = z.infer<typeof nodeSchema>;
export type Knowledge = z.infer<typeof knowledgeSchema>;
export type KnowledgePatch = z.infer<typeof knowledgePatchSchema>;
