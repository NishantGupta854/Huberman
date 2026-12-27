import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, forceZ } from "d3-force-3d";
import type { Knowledge } from "./schema";

export type Vec3 = [number, number, number];
export type Edge = { source: string; target: string };
export type GraphLayout = {
  positions: Map<string, Vec3>;
  /** Center of each category's cluster. */
  regions: Map<string, Vec3>;
  edges: Edge[];
};

export function getEdges(k: Knowledge): Edge[] {
  const seen = new Set<string>();
  const edges: Edge[] = [];
  for (const node of k.nodes)
    for (const other of node.relatedNodes) {
      const key = [node.id, other].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ source: node.id, target: other });
    }
  return edges;
}

/**
 * Runs a force simulation to completion. Each category pulls toward its own
 * anchor, so clusters read as separate constellations. The result is the same on every load.
 */
export function computeLayout(k: Knowledge, dimensions: 2 | 3, portrait = false): GraphLayout {
  // Spread the clusters along the longer side of the screen.
  const [spreadX, spreadY] = portrait ? [24, 44] : [46, 27];
  const edges = getEdges(k);
  const anchors = new Map(
    k.categories.map((c, i) => {
      const angle = (i / k.categories.length) * Math.PI * 2 + Math.PI * 0.9;
      const z = dimensions === 3 ? (i % 2 ? 14 : -14) : 0;
      return [c.id, [Math.cos(angle) * spreadX, Math.sin(angle) * spreadY, z] as Vec3];
    }),
  );
  const nodes = k.nodes.map((n) => ({ id: n.id, category: n.category, hub: n.hub, x: 0, y: 0, z: 0 }));
  // Seed each node near its anchor on a small spiral, which avoids random starts.
  nodes.forEach((n, i) => {
    const [ax, ay, az] = anchors.get(n.category)!;
    const a = i * 2.39996;
    n.x = ax + Math.cos(a) * 6;
    n.y = ay + Math.sin(a) * 6;
    n.z = dimensions === 3 ? az + Math.sin(a * 1.7) * 8 : 0;
  });

  type N = (typeof nodes)[number];
  const pull = (axis: 0 | 1 | 2) => (n: N) => anchors.get(n.category)![axis];
  const simulation = forceSimulation(nodes, dimensions)
    .force("link", forceLink(edges.map((e) => ({ ...e }))).id((n: N) => n.id).distance(15).strength(0.06))
    .force("charge", forceManyBody().strength(-46).distanceMax(70))
    .force("collide", forceCollide((n: N) => (n.hub ? 6 : 4.6)))
    .force("x", forceX(pull(0)).strength(portrait ? 0.32 : 0.13))
    .force("y", forceY(pull(1)).strength(0.13));
  if (dimensions === 3) simulation.force("z", forceZ(pull(2)).strength(0.13));
  simulation.stop().tick(320);

  const mean = nodes.reduce((s, n) => [s[0] + n.x, s[1] + n.y, s[2] + n.z], [0, 0, 0]).map((v) => v / (nodes.length || 1));
  const positions = new Map(nodes.map((n) => [n.id, [n.x - mean[0], n.y - mean[1], n.z - mean[2]] as Vec3]));
  const regions = new Map(
    k.categories.map((c) => {
      const members = k.nodes.filter((n) => n.category === c.id).map((n) => positions.get(n.id)!);
      const sum = members.reduce<Vec3>((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]);
      return [c.id, sum.map((v) => v / (members.length || 1)) as Vec3];
    }),
  );
  return { positions, regions, edges };
}
