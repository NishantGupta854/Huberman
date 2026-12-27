"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { computeLayout } from "@/lib/layout";
import type { Knowledge } from "@/lib/schema";
import { buildIndex, searchNodes } from "@/lib/search";
import { Constellation2D } from "./Constellation2D";
import { DetailDrawer } from "./DetailDrawer";
import { FilterBar, type Filters } from "./FilterBar";
import { SearchBar } from "./SearchBar";
import { useIsWide, useReducedMotion, useWebGL } from "./hooks";

const Constellation3D = dynamic(() => import("./Constellation3D"), { ssr: false });

const NO_FILTERS: Filters = { categories: new Set(), daily: false };

export function Explorer({ knowledge, initialId }: { knowledge: Knowledge; initialId: string | null }) {
  const [selectedId, setSelectedId] = useState(initialId);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [prefer2D, setPrefer2D] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const reducedMotion = useReducedMotion();
  const wide = useIsWide();
  const webgl = useWebGL();
  const can3D = webgl && !contextLost;
  const show3D = can3D && !prefer2D;

  const byId = useMemo(() => new Map(knowledge.nodes.map((n) => [n.id, n])), [knowledge]);
  const index = useMemo(() => buildIndex(knowledge), [knowledge]);
  const portrait = viewport.height > viewport.width;
  const layout = useMemo(() => computeLayout(knowledge, show3D ? 3 : 2, portrait), [knowledge, portrait, show3D]);
  const selected = selectedId ? byId.get(selectedId) : undefined;

  const onContextLost = useCallback(() => setContextLost(true), []);

  const passesFilters = useCallback(
    (id: string) => {
      const node = byId.get(id)!;
      return (!filters.categories.size || filters.categories.has(node.category)) && (!filters.daily || node.daily);
    },
    [byId, filters],
  );
  const results = useMemo(
    () => (query.trim() ? searchNodes(index, query) : knowledge.nodes).filter((n) => passesFilters(n.id)),
    [index, knowledge, passesFilters, query],
  );
  const filtering = filters.daily || filters.categories.size > 0;

  // An open topic lights its neighborhood. Otherwise search and filters decide.
  const lit = useMemo(() => {
    if (selected) return new Set([selected.id, ...selected.relatedNodes]);
    if (query.trim() || filtering) return new Set(results.map((n) => n.id));
    return null;
  }, [filtering, query, results, selected]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    setHoveredId(null);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("node", id);
    else url.searchParams.delete("node");
    window.history.replaceState(null, "", url);
  }, []);

  // Searching or filtering is a new question, so step out of the open topic to show the answer.
  const changeQuery = (next: string) => {
    setQuery(next);
    if (next.trim() && selectedId) select(null);
  };
  const changeFilters = (next: Filters) => {
    setFilters(next);
    if (selectedId) select(null);
  };
  const reset = () => {
    select(null);
    setQuery("");
    setFilters(NO_FILTERS);
    setResetKey((k) => k + 1);
  };

  useEffect(() => {
    const measure = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [select]);

  const inset = useMemo(
    () => ({ right: selected && wide ? 456 : 0, bottom: selected && !wide ? viewport.height * 0.62 : 0 }),
    [selected, viewport.height, wide],
  );
  const canvasProps = {
    knowledge, layout, selectedId, hoveredId, lit, resetKey, inset, reducedMotion,
    onSelect: select, onHover: setHoveredId,
  };

  return (
    <main className="fixed inset-0 overflow-hidden">
      {webgl !== undefined && viewport.width > 0 &&
        (show3D ? (
          <Constellation3D {...canvasProps} onContextLost={onContextLost} />
        ) : (
          <Constellation2D {...canvasProps} viewport={viewport} />
        ))}

      <header
        className="@container pointer-events-none absolute top-0 left-0 z-20 flex flex-col gap-3 p-3 md:p-5"
        style={{ right: inset.right }}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 @3xl:gap-x-4 @3xl:flex-nowrap">
          <h1 className="font-display text-[1.15rem] leading-none whitespace-nowrap @3xl:text-[1.7rem]">
            HubermanLab <span className="italic">Constellation</span>
          </h1>
          <div className="pointer-events-auto order-last w-full @3xl:order-none @3xl:mx-auto @3xl:max-w-md">
            <SearchBar
              query={query}
              results={results}
              knowledge={knowledge}
              onQuery={changeQuery}
              onPick={(id) => select(id)}
            />
          </div>
          <div className="pointer-events-auto ml-auto flex shrink-0 gap-2 @3xl:ml-0">
            {can3D && (
              <button type="button" onClick={() => setPrefer2D((v) => !v)} className="glass h-9 cursor-pointer rounded-full px-3 text-[13px] whitespace-nowrap @3xl:h-10 @3xl:px-4 @3xl:text-sm font-medium hover:border-white/40">
                {show3D ? "2D map" : "3D map"}
              </button>
            )}
            <button type="button" onClick={reset} className="glass h-9 cursor-pointer rounded-full px-3 text-[13px] whitespace-nowrap @3xl:h-10 @3xl:px-4 @3xl:text-sm font-medium hover:border-white/40">
              Reset
            </button>
          </div>
        </div>
        <FilterBar knowledge={knowledge} filters={filters} onChange={changeFilters} />
      </header>

      {selected && (
        <DetailDrawer key={selected.id} node={selected} knowledge={knowledge} byId={byId} onSelect={select} />
      )}

      <p className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[70vw] text-xs text-muted md:bottom-5 md:left-5">
        Unofficial fan project. For learning only, not medical advice.
      </p>
      <p className="sr-only" role="status">
        {query.trim() || filtering ? `${results.length} topics match` : ""}
      </p>
    </main>
  );
}
