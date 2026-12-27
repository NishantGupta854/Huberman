import type { Knowledge } from "@/lib/schema";

export type Filters = { categories: ReadonlySet<string>; daily: boolean };

type Props = { knowledge: Knowledge; filters: Filters; onChange: (next: Filters) => void };

function Chip({ on, color, label, onClick }: { on: boolean; color?: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="glass flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap hover:border-white/40"
      style={on ? { background: color ?? "#e9edf7", borderColor: "transparent", color: "#070c18" } : undefined}
    >
      {color && (
        <span aria-hidden className="size-2.5 rounded-full" style={{ background: on ? "#070c18" : color, boxShadow: on ? "none" : `0 0 8px ${color}` }} />
      )}
      {label}
    </button>
  );
}

export function FilterBar({ knowledge, filters, onChange }: Props) {
  const toggle = (id: string) => {
    const categories = new Set(filters.categories);
    if (!categories.delete(id)) categories.add(id);
    onChange({ ...filters, categories });
  };
  return (
    <div role="group" aria-label="Filter topics" className="scrollbar-none pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 py-1 md:mx-0 md:w-fit md:max-w-full md:px-0">
      <Chip on={filters.daily} label="Daily protocols" onClick={() => onChange({ ...filters, daily: !filters.daily })} />
      {knowledge.categories.map((c) => (
        <Chip key={c.id} on={filters.categories.has(c.id)} color={c.color} label={c.shortLabel} onClick={() => toggle(c.id)} />
      ))}
    </div>
  );
}
