"use client";
import { useEffect, useRef } from "react";
import type { Knowledge, KnowledgeNode } from "@/lib/schema";
import { clipUrl, formatTimestamp } from "@/lib/youtube";

type Props = {
  node: KnowledgeNode;
  knowledge: Knowledge;
  byId: Map<string, KnowledgeNode>;
  onSelect: (id: string | null) => void;
};

const KIND = { concept: "Concept", protocol: "Protocol", supplement: "Supplement" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="mb-2.5 text-[15px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function DetailDrawer({ node, knowledge, byId, onSelect }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const category = knowledge.categories.find((c) => c.id === node.category)!;
  const colorOf = (id: string) => knowledge.categories.find((c) => c.id === byId.get(id)!.category)!.color;

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <aside
      aria-label={`${node.label} details`}
      className="drawer glass absolute inset-x-0 bottom-0 z-30 flex h-[62dvh] flex-col rounded-t-3xl md:inset-x-auto md:top-5 md:right-5 md:bottom-5 md:h-auto md:w-[26rem] md:rounded-3xl"
    >
      <div className="flex items-start gap-3 px-5 pt-5 pb-4 md:px-6 md:pt-6">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[13px] text-muted">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: category.color, boxShadow: `0 0 10px ${category.color}` }} />
            {category.label}, {KIND[node.kind].toLowerCase()}
          </p>
          <h2 ref={heading} tabIndex={-1} className="mt-1.5 font-display text-[1.95rem] leading-[1.08] text-balance outline-none">
            {node.label}
          </h2>
        </div>
        <button type="button" aria-label="Close details" onClick={() => onSelect(null)} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-line text-xl leading-none hover:border-white/40">
          ×
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-8 text-[15px] leading-relaxed md:px-6">
        <p className="rounded-2xl p-4 text-[17px] leading-snug font-medium" style={{ background: `color-mix(in srgb, ${category.color} 17%, transparent)` }}>
          {node.actionableProtocol}
        </p>

        <Section title="Overview">
          <p>{node.summary}</p>
        </Section>

        <Section title="Why it works">
          <p className="text-[#c9d2e6]">{node.scienceRationale}</p>
        </Section>

        <Section title="Action plan">
          <dl className="mb-4 divide-y divide-line border-y border-line text-sm">
            {(["timing", "dosage", "frequency"] as const).map((key) => (
              <div key={key} className="flex gap-4 py-2.5">
                <dt className="w-20 shrink-0 text-muted">{{ timing: "Timing", dosage: "Amount", frequency: "Frequency" }[key]}</dt>
                <dd>{node.actionPlan[key]}</dd>
              </div>
            ))}
          </dl>
          <ol className="space-y-2.5">
            {node.actionPlan.steps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span aria-hidden className="mt-0.5 grid size-5.5 shrink-0 place-items-center rounded-full text-xs font-bold text-ink" style={{ background: category.color }}>
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </Section>

        {node.caution && (
          <section className="mt-6 rounded-2xl border border-[#ffcf70]/45 bg-[#ffcf70]/10 p-4 text-sm">
            <h3 className="mb-1 font-semibold text-[#ffd98c]">Before you try this</h3>
            <p>{node.caution}</p>
          </section>
        )}

        <Section title="Source episodes">
          <ul className="space-y-2.5">
            {node.episodes.map((clip) => {
              const episode = knowledge.episodes[clip.episodeId];
              return (
                <li key={`${clip.episodeId}-${clip.startSeconds}`}>
                  <a
                    href={clipUrl(episode.youtubeId, clip.startSeconds)}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-2xl border border-line bg-white/4 p-4 hover:border-white/40 hover:bg-white/8"
                  >
                    <span className="block leading-snug font-semibold">{episode.title}</span>
                    <span className="mt-1 block text-[13px] text-muted">
                      {episode.number ? `Episode ${episode.number}` : "Unnumbered episode"}, {episode.published.slice(0, 4)}
                    </span>
                    <span className="mt-2 block text-sm">{clip.clipSummary}</span>
                    <span className="mt-2.5 block text-sm font-semibold" style={{ color: category.color }}>
                      ▶ Watch on YouTube at {formatTimestamp(clip.startSeconds)}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="Connected topics">
          <ul className="flex flex-wrap gap-2">
            {node.relatedNodes.map((id) => (
              <li key={id}>
                <button type="button" onClick={() => onSelect(id)} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-line px-3.5 text-left text-sm hover:border-white/40 hover:bg-white/8">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: colorOf(id) }} />
                  {byId.get(id)!.label}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </aside>
  );
}
