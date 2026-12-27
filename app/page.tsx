import { Explorer } from "@/components/Explorer";
import { loadKnowledge } from "@/lib/knowledge";

export default async function Home({ searchParams }: { searchParams: Promise<{ node?: string | string[] }> }) {
  const [knowledge, { node }] = await Promise.all([loadKnowledge(), searchParams]);
  const initialId = knowledge.nodes.find((n) => n.id === node)?.id ?? null;
  return <Explorer knowledge={knowledge} initialId={initialId} />;
}
