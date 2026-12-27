import type { GraphLayout } from "@/lib/layout";
import type { Knowledge } from "@/lib/schema";

/** How far the drawer covers the canvas, in pixels, so the view can center in what is left. */
export type Inset = { right: number; bottom: number };

export type ConstellationProps = {
  knowledge: Knowledge;
  layout: GraphLayout;
  selectedId: string | null;
  hoveredId: string | null;
  /** Nodes to light up. Null means everything is lit. */
  lit: ReadonlySet<string> | null;
  /** Bumped when the user asks to reset the view. */
  resetKey: number;
  inset: Inset;
  reducedMotion: boolean;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
};
