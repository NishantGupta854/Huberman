"use client";
import { Line, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import type { GraphLayout } from "@/lib/layout";
import type { KnowledgeNode } from "@/lib/schema";
import type { ConstellationProps } from "./types";

const FOV = 50;
/** Closest and farthest the camera sits from an open topic. */
const FOCUS_RANGE = [58, 105] as const;
/** Space kept clear for the header and footer, in pixels. */
const HEADER = 135;
const FOOTER = 50;
const INK = "#070c18";

/** Frame-rate independent easing toward a goal. */
const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * Math.min(delta, 0.1));

type Stops = [offset: number, alpha: number][];
const GLOW: Stops = [[0, 1], [0.12, 0.6], [0.4, 0.15], [1, 0]];
const DISC: Stops = [[0, 1], [0.86, 1], [0.96, 0], [1, 0]];

function useRadialTexture(stops: Stops) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [offset, alpha] of stops) gradient.addColorStop(offset, `rgba(255,255,255,${alpha})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }, [stops]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Distant stars, plus the faint coordinate grid found on printed star charts. */
function Sky({ glow }: { glow: THREE.Texture }) {
  const { stars, grid } = useMemo(() => {
    const stars: number[] = [];
    for (let i = 0; i < 1400; i++) {
      // Evenly spread directions with a repeatable, irregular distance.
      const y = 1 - ((i + 0.5) / 1400) * 2;
      const a = i * 2.39996 + Math.sin(i * 12.9898) * 1.7;
      const r = 260 + Math.abs(Math.sin(i * 78.233)) * 220;
      const flat = Math.sqrt(1 - y * y);
      stars.push(Math.cos(a) * flat * r, y * r, Math.sin(a) * flat * r);
    }
    const grid: number[] = [];
    const R = 230;
    const at = (lat: number, lon: number) => [
      R * Math.cos(lat) * Math.cos(lon), R * Math.sin(lat), R * Math.cos(lat) * Math.sin(lon),
    ];
    const STEP = Math.PI / 48;
    for (let m = 0; m < 12; m++)
      for (let t = -Math.PI / 2; t < Math.PI / 2 - 1e-6; t += STEP)
        grid.push(...at(t, (m * Math.PI) / 6), ...at(t + STEP, (m * Math.PI) / 6));
    for (let p = -2; p <= 2; p++)
      for (let t = 0; t < Math.PI * 2 - 1e-6; t += STEP)
        grid.push(...at((p * Math.PI) / 6, t), ...at((p * Math.PI) / 6, t + STEP));
    return { stars: new Float32Array(stars), grid: new Float32Array(grid) };
  }, []);
  // The sky travels with the camera, so it always feels infinitely far away.
  const sky = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    sky.current?.position.copy(camera.position);
  });
  return (
    <group ref={sky} rotation={[0.42, 0, 0.18]}>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[stars, 3]} />
        </bufferGeometry>
        <pointsMaterial map={glow} size={5.5} color="#c9d5f5" transparent opacity={0.95} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[grid, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#7f95cf" transparent opacity={0.13} depthWrite={false} />
      </lineSegments>
    </group>
  );
}

type SceneProps = ConstellationProps & { labels: React.RefObject<HTMLDivElement | null>; onContextLost: () => void };

function Edges({ layout, colorOf, lit, focusId }: { layout: GraphLayout; colorOf: Map<string, THREE.Color>; lit: ConstellationProps["lit"]; focusId: string | null }) {
  const points = useMemo(
    () => layout.edges.flatMap((e) => [layout.positions.get(e.source)!, layout.positions.get(e.target)!]),
    [layout],
  );
  // Blending is additive, so scaling a color down works like lowering its opacity.
  const shade = (base: number, hidden: number) =>
    layout.edges.flatMap((e) => {
      const active = focusId === e.source || focusId === e.target;
      const k = active ? 1 : !lit || (lit.has(e.source) && lit.has(e.target)) ? base : hidden;
      return [colorOf.get(e.source)!, colorOf.get(e.target)!].map((c) => [c.r * k, c.g * k, c.b * k] as [number, number, number]);
    });
  const shared = {
    points, segments: true, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.AdditiveBlending, raycast: () => null,
  } as const;
  return (
    <>
      <Line {...shared} vertexColors={shade(0.13, 0.008)} lineWidth={1.4} />
      <Line {...shared} vertexColors={shade(0.1, 0)} lineWidth={7} opacity={0.22} />
    </>
  );
}

/** Small lights that travel along the connections of the focused node. */
function Pulses({ layout, focusId, color, glow }: { layout: GraphLayout; focusId: string; color: THREE.Color; glow: THREE.Texture }) {
  const paths = useMemo(
    () =>
      layout.edges
        .filter((e) => e.source === focusId || e.target === focusId)
        .map((e) => [focusId, e.source === focusId ? e.target : e.source].map((id) => new THREE.Vector3(...layout.positions.get(id)!))),
    [focusId, layout],
  );
  const positions = useMemo(() => new Float32Array(paths.length * 3), [paths]);
  const attribute = useRef<THREE.BufferAttribute>(null);
  const point = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    if (!attribute.current) return;
    paths.forEach(([a, b], i) => {
      point.lerpVectors(a, b, (clock.elapsedTime * 0.35 + i * 0.37) % 1).toArray(positions, i * 3);
    });
    attribute.current.needsUpdate = true;
  });
  return (
    <points key={focusId} frustumCulled={false} raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute ref={attribute} attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial map={glow} size={3} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function Nodes({ knowledge, layout, colorOf, lit, selectedId, hoveredId, reducedMotion, glow, onSelect, onHover }: ConstellationProps & { colorOf: Map<string, THREE.Color>; glow: THREE.Texture }) {
  const groups = useRef(new Map<string, THREE.Group>());
  const disc = useRadialTexture(DISC);
  const hit = useMemo(() => new THREE.SphereGeometry(1, 8, 8), []);
  useEffect(() => () => hit.dispose(), [hit]);

  useFrame(({ clock }, delta) => {
    const k = ease(9, delta);
    knowledge.nodes.forEach((node, i) => {
      const group = groups.current.get(node.id);
      if (!group) return;
      const [halo, body, spark] = group.children as THREE.Sprite[];
      const strong = node.id === selectedId || node.id === hoveredId;
      const on = strong || !lit || lit.has(node.id);
      const twinkle = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 1.1 + i * 1.9) * 0.07;
      const size = (node.hub ? 1.25 : 0.8) * (strong ? 1.35 : 1);
      body.scale.setScalar(THREE.MathUtils.lerp(body.scale.x, size * 1.8, k));
      spark.scale.setScalar(body.scale.x * 1.5);
      halo.scale.setScalar(THREE.MathUtils.lerp(halo.scale.x, size * (strong ? 12 : 9) * twinkle, k));
      halo.material.opacity = THREE.MathUtils.lerp(halo.material.opacity, on ? (strong ? 1 : 0.8) : 0.1, k);
      body.material.opacity = THREE.MathUtils.lerp(body.material.opacity, on ? 1 : 0.28, k);
      spark.material.opacity = THREE.MathUtils.lerp(spark.material.opacity, on ? 0.95 : 0, k);
    });
  });

  return knowledge.nodes.map((node) => {
    const color = colorOf.get(node.id)!;
    return (
      <group
        key={node.id}
        position={layout.positions.get(node.id)}
        ref={(g) => {
          if (g) groups.current.set(node.id, g);
          else groups.current.delete(node.id);
        }}
      >
        <sprite scale={0.01} renderOrder={1} raycast={() => null}>
          <spriteMaterial map={glow} color={color} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        <sprite scale={0.01} renderOrder={2} raycast={() => null}>
          <spriteMaterial map={disc} color={color} transparent depthWrite={false} />
        </sprite>
        <sprite scale={0.01} renderOrder={3} raycast={() => null}>
          <spriteMaterial map={glow} transparent depthWrite={false} />
        </sprite>
        <mesh
          geometry={hit}
          scale={node.hub ? 2.8 : 2.4}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            if (e.delta <= 6) onSelect(node.id); // a larger delta means the user was dragging
          }}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            onHover(node.id);
          }}
          onPointerOut={() => onHover(null)}
        >
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    );
  });
}

/** Flies to the selected node and keeps it centered in the area the drawer leaves free. */
function CameraRig({ knowledge, layout, selectedId, resetKey, inset, reducedMotion }: ConstellationProps) {
  const controls = useRef<Controls>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const flight = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const offset = useRef({ x: 0, y: 0 });
  const touched = useRef(false);
  const last = useRef<{ resetKey: number; selectedId: string | null } | null>(null);

  const home = useMemo(() => {
    const points = [...layout.positions.values()];
    const tan = Math.tan(((FOV / 2) * Math.PI) / 180);
    const aspect = size.width / Math.max(1, size.height);
    const usable = Math.max(0.4, 1 - (HEADER + FOOTER) / size.height);
    // Back away until every star, with room for its label, is inside the free area.
    const distance = Math.max(
      40,
      ...points.map(([x, y, z]) => z + Math.max((Math.abs(y) + 4) / (tan * usable), (Math.abs(x) + 7) / (tan * aspect))),
    );
    return new THREE.Vector3(0, distance * 0.06, distance);
  }, [layout, size.width, size.height]);

  useEffect(() => {
    if (!last.current) camera.position.copy(home).multiplyScalar(1.25); // opening move: a short push in
    if (selectedId) {
      const target = new THREE.Vector3(...layout.positions.get(selectedId)!);
      // Stand far enough back to show most of the connected topics.
      const reach = knowledge.nodes
        .find((n) => n.id === selectedId)!
        .relatedNodes.map((id) => target.distanceTo(new THREE.Vector3(...layout.positions.get(id)!)))
        .sort((a, b) => a - b);
      const typical = reach[Math.floor(reach.length * 0.7)] ?? 0;
      const distance = THREE.MathUtils.clamp(typical * 2.3, ...FOCUS_RANGE);
      const from = controls.current?.target ?? new THREE.Vector3();
      const direction = camera.position.clone().sub(from);
      if (direction.lengthSq() < 1) direction.copy(home);
      flight.current = { target, position: target.clone().add(direction.setLength(distance)) };
    } else if (last.current && resetKey !== last.current.resetKey) {
      touched.current = false;
      flight.current = { target: new THREE.Vector3(), position: home.clone() };
    } else if (last.current?.selectedId) {
      // Closing a topic pulls back to the full map from the same angle.
      const direction = camera.position.clone().sub(controls.current?.target ?? new THREE.Vector3());
      flight.current = { target: new THREE.Vector3(), position: direction.setLength(home.length()) };
    } else if (!touched.current) {
      flight.current = { target: new THREE.Vector3(), position: home.clone() };
    }
    last.current = { resetKey, selectedId };
  }, [camera, home, knowledge, layout, resetKey, selectedId]);

  useFrame((_, delta) => {
    const orbit = controls.current;
    if (!orbit) return;
    const goal = flight.current;
    if (goal) {
      const k = reducedMotion ? 1 : ease(3.6, delta);
      camera.position.lerp(goal.position, k);
      orbit.target.lerp(goal.target, k);
      if (camera.position.distanceTo(goal.position) < 0.05) flight.current = null;
      orbit.update();
    }
    const k = reducedMotion ? 1 : ease(5, delta);
    offset.current.x += (inset.right / 2 - offset.current.x) * k;
    offset.current.y += ((inset.bottom - (inset.right ? 0 : HEADER - FOOTER)) / 2 - offset.current.y) * k;
    camera.setViewOffset(size.width, size.height, offset.current.x, offset.current.y, size.width, size.height);
  });

  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.55}
      minDistance={14}
      maxDistance={420}
      autoRotate={!reducedMotion && !selectedId}
      autoRotateSpeed={0.22}
      onStart={() => {
        flight.current = null; // the user always wins over the animation
        touched.current = true;
      }}
    />
  );
}

/** Places HTML labels over the canvas each frame and hides the ones that would overlap. */
function LabelPlacer({ knowledge, layout, lit, selectedId, hoveredId, labels }: SceneProps) {
  const { camera, size } = useThree();
  const point = useMemo(() => new THREE.Vector3(), []);
  const widths = useRef(new Map<HTMLElement, number>());
  const elements = useRef(new Map<string, HTMLElement>());
  const order = useMemo(() => {
    const rank = (n: KnowledgeNode) =>
      n.id === hoveredId ? 0 : n.id === selectedId ? 1 : lit?.has(n.id) ? (n.hub ? 2 : 3) : n.hub ? 4 : 5;
    return [...knowledge.nodes].sort((a, b) => rank(a) - rank(b));
  }, [hoveredId, knowledge, lit, selectedId]);

  useEffect(() => {
    const cache = widths.current;
    for (const el of labels.current?.querySelectorAll<HTMLElement>("[data-key]") ?? []) elements.current.set(el.dataset.key!, el);
    void document.fonts.ready.then(() => cache.clear());
  }, [knowledge, labels]);

  useFrame(() => {
    const placed: [number, number, number, number][] = [];
    const show = (el: HTMLElement, x: number, y: number, opacity: number, w: number, h: number) => {
      const box: [number, number, number, number] = [x - w / 2 - 5, y - 2, x + w / 2 + 5, y + h + 2];
      const clear = opacity > 0 && placed.every((p) => box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3]);
      if (clear) placed.push(box);
      el.style.opacity = clear ? String(opacity) : "0";
      el.style.transform = `translate3d(${x - w / 2}px, ${y}px, 0)`;
    };
    const width = (el: HTMLElement) => {
      const known = widths.current.get(el);
      if (known) return known;
      widths.current.set(el, el.offsetWidth);
      return el.offsetWidth;
    };
    const unit = size.height / (2 * Math.tan(((FOV / 2) * Math.PI) / 180));

    const placeNode = (node: KnowledgeNode) => {
      const el = elements.current.get(node.id);
      if (!el) return;
      point.set(...layout.positions.get(node.id)!);
      const distance = point.distanceTo(camera.position);
      point.project(camera);
      const strong = node.id === selectedId || node.id === hoveredId;
      const on = strong || !lit || lit.has(node.id);
      const x = ((point.x + 1) / 2) * size.width;
      const y = ((1 - point.y) / 2) * size.height + ((node.hub ? 2 : 1.4) * unit) / distance + 3;
      const visible = point.z < 1 && on && x > 0 && x < size.width && (y > HEADER - 15 || node.id === selectedId);
      const far = lit ? 1 : THREE.MathUtils.clamp(1.45 - distance / 260, 0.75, 1) * (node.hub ? 1.25 : 1);
      show(el, x, y, visible ? (strong ? 1 : Math.min(1, far)) : 0, width(el), 16);
    };
    const placeRegions = () => knowledge.categories.forEach((category) => {
      const el = elements.current.get(`region-${category.id}`);
      if (!el) return;
      const [rx, ry, rz] = layout.regions.get(category.id)!;
      point.set(rx * 1.5, ry * 1.62 + 2, rz).project(camera);
      const half = width(el) / 2 + 12;
      const x = THREE.MathUtils.clamp(((point.x + 1) / 2) * size.width, half, size.width - half);
      const y = Math.max(((1 - point.y) / 2) * size.height, HEADER - 8);
      show(el, x, y, point.z < 1 && !selectedId ? 0.8 : 0, width(el), 28);
    });

    // Priority order: hubs and highlighted stars, then region names, then everything else that fits.
    const first = order.filter((n) => n.id === hoveredId || (lit ? lit.has(n.id) : n.hub));
    first.forEach(placeNode);
    placeRegions();
    order.filter((n) => !first.includes(n)).forEach(placeNode);
  });
  return null;
}

function Scene(props: SceneProps) {
  const { knowledge, layout, lit, selectedId, hoveredId, reducedMotion, onHover, onContextLost } = props;
  const glow = useRadialTexture(GLOW);
  const canvas = useThree((s) => s.gl.domElement);
  const colorOf = useMemo(() => {
    const byCategory = new Map(knowledge.categories.map((c) => [c.id, new THREE.Color(c.color)]));
    return new Map(knowledge.nodes.map((n) => [n.id, byCategory.get(n.category)!]));
  }, [knowledge]);
  const focusId = hoveredId ?? selectedId;

  useEffect(() => {
    canvas.style.cursor = hoveredId ? "pointer" : "grab";
  }, [canvas, hoveredId]);
  useEffect(() => () => onHover(null), [onHover]);
  // Unmounting also drops the context on purpose, so stop listening before that happens.
  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onContextLost);
    return () => canvas.removeEventListener("webglcontextlost", onContextLost);
  }, [canvas, onContextLost]);

  return (
    <>
      <Sky glow={glow} />
      <Edges layout={layout} colorOf={colorOf} lit={lit} focusId={focusId} />
      {focusId && !reducedMotion && <Pulses layout={layout} focusId={focusId} color={colorOf.get(focusId)!} glow={glow} />}
      <Nodes {...props} colorOf={colorOf} glow={glow} />
      <CameraRig {...props} />
      <LabelPlacer {...props} />
    </>
  );
}

export default function Constellation3D({ onContextLost, ...props }: ConstellationProps & { onContextLost: () => void }) {
  const labels = useRef<HTMLDivElement>(null);
  const { knowledge, onSelect } = props;
  return (
    <div className="absolute inset-0">
      <Canvas
        aria-hidden
        dpr={[1, 2]}
        camera={{ fov: FOV, near: 0.5, far: 900, position: [0, 10, 170] }}
        gl={{ antialias: true }}
        onPointerMissed={(e) => e.type === "click" && onSelect(null)}
        onCreated={({ scene }) => {
          scene.background = new THREE.Color(INK);
        }}
      >
        <Scene {...props} labels={labels} onContextLost={onContextLost} />
      </Canvas>
      <div ref={labels} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {knowledge.categories.map((c) => (
          <span key={c.id} data-key={`region-${c.id}`} className="region-label" style={{ color: c.color }}>
            {c.label}
          </span>
        ))}
        {knowledge.nodes.map((n) => (
          <span key={n.id} data-key={n.id} className="star-label">
            {n.label}
          </span>
        ))}
      </div>
    </div>
  );
}
