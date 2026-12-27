import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ingest } from "@/lib/knowledge";
import { knowledgePatchSchema } from "@/lib/schema";

const MAX_BYTES = 1_000_000;
const digest = (value: string) => createHash("sha256").update(value).digest();

/** POST /api/ingest: upserts categories, episodes and nodes. Needs "Authorization: Bearer $INGEST_TOKEN". */
export async function POST(request: Request) {
  const token = process.env.INGEST_TOKEN;
  if (!token) return Response.json({ error: "Ingestion is off. Set INGEST_TOKEN to enable it." }, { status: 503 });
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!timingSafeEqual(digest(given), digest(token)))
    return Response.json({ error: "Missing or wrong token." }, { status: 401 });

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES)
    return Response.json({ error: "Payload is over 1 MB." }, { status: 413 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body is not valid JSON." }, { status: 400 });
  }
  const parsed = knowledgePatchSchema.safeParse(body);
  if (!parsed.success)
    return Response.json({ error: "Data does not match the schema.", details: z.prettifyError(parsed.error) }, { status: 422 });

  const issues = await ingest(parsed.data);
  if (issues.length) return Response.json({ error: "Broken references.", details: issues }, { status: 422 });
  return Response.json({
    ok: true,
    accepted: { nodes: parsed.data.nodes?.length ?? 0, episodes: Object.keys(parsed.data.episodes ?? {}).length },
  });
}
