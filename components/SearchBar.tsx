"use client";
import { useEffect, useRef, useState } from "react";
import type { Knowledge, KnowledgeNode } from "@/lib/schema";

type Props = {
  query: string;
  results: KnowledgeNode[];
  knowledge: Knowledge;
  onQuery: (query: string) => void;
  onPick: (id: string) => void;
};

export function SearchBar({ query, results, knowledge, onQuery, onPick }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const colors = new Map(knowledge.categories.map((c) => [c.id, c]));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.("input, textarea, [contenteditable]");
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const pick = (id: string) => {
    setOpen(false);
    setActive(-1);
    input.current?.blur();
    onPick(id);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (!results.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? results.length - 1 : (i + step + results.length) % results.length));
    } else if (event.key === "Enter") {
      const target = results[active] ?? (query.trim() ? results[0] : undefined);
      if (target) pick(target.id);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className="relative">
      <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-4 z-10 size-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="8.5" cy="8.5" r="6" />
        <path d="m13 13 4.5 4.5" />
      </svg>
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Search topics"
        aria-expanded={open}
        aria-controls="search-results"
        aria-activedescendant={open && active >= 0 ? `result-${results[active]?.id}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Search caffeine, cold plunge, sleep"
        value={query}
        onChange={(e) => {
          onQuery(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="glass h-11 w-full rounded-full pr-11 pl-11 text-base placeholder:text-muted md:text-[15px]"
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onQuery("");
            setActive(-1);
            input.current?.focus();
          }}
          className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-lg text-muted hover:text-text"
        >
          ×
        </button>
      )}
      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl" onMouseDown={(e) => e.preventDefault()}>
          {results.length ? (
            <ul ref={list} id="search-results" role="listbox" aria-label="Topics" className="max-h-[min(46dvh,22rem)] overflow-y-auto p-1.5">
              {results.map((node, i) => (
                <li
                  key={node.id}
                  id={`result-${node.id}`}
                  role="option"
                  aria-selected={i === active}
                  onClick={() => pick(node.id)}
                  onMouseMove={() => setActive(i)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm ${i === active ? "bg-white/10" : ""}`}
                >
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: colors.get(node.category)?.color }} />
                  <span className="min-w-0 flex-1 truncate font-medium">{node.label}</span>
                  <span className="shrink-0 text-xs text-muted">{colors.get(node.category)?.shortLabel}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p id="search-results" className="p-4 text-sm text-muted">
              No topics match. Try a broader word, or turn off a filter.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
