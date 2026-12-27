"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ConstellationProps } from "./types";

type View = { x: number; y: number; scale: number };
type Props = ConstellationProps & { viewport: { width: number; height: number } };

const HEADER = 120;

/** SVG version of the map. Used on request, or when WebGL is not available. */
export function Constellation2D({
  knowledge, layout, selectedId, hoveredId, lit, resetKey, inset, reducedMotion, viewport, onSelect, onHover,
}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View | null>(null);
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const colors = useMemo(() => new Map(knowledge.categories.map((c) => [c.id, c.color])), [knowledge]);

  const home = useMemo<View>(() => {
    const points = [...layout.positions.values()];
    const span = (axis: 0 | 1) => 2 * Math.max(1, ...points.map((p) => Math.abs(p[axis])));
    const height = viewport.height - HEADER - 30;
    const fit = Math.min(viewport.width / (span(0) + 26), height / (span(1) + 14));
    return { x: viewport.width / 2, y: HEADER + height / 2, scale: Math.max(3, fit) };
  }, [layout, viewport]);
  const current = view ?? home;

  // Runs before the centering effect below, so an open topic still wins on first render.
  useEffect(() => setView(null), [resetKey, layout]);

  // Center the selected node in the part of the screen the drawer leaves free.
  useEffect(() => {
    if (!selectedId) return;
    const [x, y] = layout.positions.get(selectedId)!;
    setView((v) => {
      const scale = Math.max((v ?? home).scale, home.scale * 1.35);
      const top = inset.bottom ? HEADER + 20 : 0;
      return {
        scale,
        x: (viewport.width - inset.right) / 2 - x * scale,
        y: (top + viewport.height - inset.bottom) / 2 + y * scale,
      };
    });
  }, [home, inset, layout, selectedId, viewport]);

  const zoomAt = (px: number, py: number, factor: number) =>
    setView((v) => {
      const from = v ?? home;
      const scale = Math.min(40, Math.max(2, from.scale * factor));
      const k = scale / from.scale;
      return { scale, x: px - (px - from.x) * k, y: py - (py - from.y) * k };
    });
  const zoomRef = useRef(zoomAt);
  zoomRef.current = zoomAt;

  // React attaches wheel listeners as passive, so page zoom can only be prevented here.
  useEffect(() => {
    const element = svg.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomRef.current(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!pointers.current.size) moved.current = 0;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    moved.current += Math.hypot(dx, dy);
    if (moved.current > 5 && !dragging) {
      setDragging(true);
      svg.current!.setPointerCapture(e.pointerId); // only once it is a drag, so clicks still reach nodes
    }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 0) zoomAt((e.clientX + other.x) / 2, (e.clientY + other.y) / 2, after / before);
    } else {
      setView((v) => ({ ...(v ?? home), x: (v ?? home).x + dx, y: (v ?? home).y + dy }));
    }
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setDragging(false);
  };

  const place = (id: string) => {
    const [x, y] = layout.positions.get(id)!;
    return { x: current.x + x * current.scale, y: current.y - y * current.scale };
  };
  const move = reducedMotion || dragging ? undefined : "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)";
  const focusId = hoveredId ?? selectedId;
  const showAllLabels = current.scale > 13;

  return (
    <svg
      ref={svg}
      aria-label="Topic map"
      className={`absolute inset-0 size-full touch-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClick={() => moved.current <= 5 && onSelect(null)}
    >
      <g>
        {layout.edges.map(({ source, target }) => {
          const a = place(source);
          const b = place(target);
          const active = focusId === source || focusId === target;
          const visible = !lit || (lit.has(source) && lit.has(target));
          const color = colors.get(knowledge.nodes.find((n) => n.id === (active && focusId === target ? target : source))!.category);
          return (
            <line key={`${source}-${target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color}
              strokeWidth={active ? 2.2 : 1.1} opacity={active ? 0.9 : visible ? 0.3 : 0.05} />
          );
        })}
      </g>
      {knowledge.nodes.map((node) => {
        const { x, y } = place(node.id);
        const color = colors.get(node.category)!;
        const on = !lit || lit.has(node.id) || hoveredId === node.id;
        const big = node.id === selectedId || node.id === hoveredId;
        const r = (node.hub ? 9 : 6) * (big ? 1.35 : 1);
        const label = on && (big || showAllLabels || node.hub || (lit !== null && lit.size <= 14));
        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            aria-label={node.label}
            style={{ transform: `translate(${x}px, ${y}px)`, transition: move, opacity: on ? 1 : 0.2 }}
            className="cursor-pointer"
            onPointerEnter={() => onHover(node.id)}
            onPointerLeave={() => onHover(null)}
            onClick={(e) => {
              e.stopPropagation();
              if (moved.current <= 5) onSelect(node.id);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              onSelect(node.id);
            }}
          >
            <circle r={20} fill="transparent" />
            <circle r={r * 2.3} fill={color} opacity={0.18} />
            <circle r={r} fill={color} />
            <circle r={r * 0.45} fill="#fff" opacity={0.85} />
            {label && (
              <text y={r + 16} textAnchor="middle" fill="#e9edf7" fontSize={12.5} fontWeight={big ? 700 : 500} stroke="#070c18" strokeWidth={4} paintOrder="stroke" className="pointer-events-none">
                {node.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
