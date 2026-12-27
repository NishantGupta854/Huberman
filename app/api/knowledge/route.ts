import type { NextRequest } from "next/server";
import { loadKnowledge } from "@/lib/knowledge";
import { buildIndex, searchNodes } from "@/lib/search";
import { clipUrl } from "@/lib/youtube";

/** GET /api/knowledge?q=caffeine&category=sleep&kind=supplement&daily=true */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const knowledge = await loadKnowledge();
  const q = params.get("q")?.trim();
  const category = params.get("category");
  const kind = params.get("kind");
  const daily = params.get("daily") === "true";

  const nodes = (q ? searchNodes(buildIndex(knowledge), q) : knowledge.nodes)
    .filter((n) => (!category || n.category === category) && (!kind || n.kind === kind) && (!daily || n.daily))
    .map((node) => ({
      ...node,
      episodes: node.episodes.map((clip) => {
        const episode = knowledge.episodes[clip.episodeId];
        return { ...clip, title: episode.title, number: episode.number, url: clipUrl(episode.youtubeId, clip.startSeconds) };
      }),
    }));
  return Response.json({ categories: knowledge.categories, count: nodes.length, nodes });
}
