import { useEffect, useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, RingGeometry, SphereGeometry, SpriteMaterial, Vector3 } from "three";
import { runtime, useStore, useTier } from "@/lib/store";
import { sound } from "@/lib/sound";
import { buildBottle, corkMat, glassMat, paperMat, twineMat } from "./bottleGeometry";

const TINTS = ["#f1fbfd", "#e9f7f9", "#f4fcfb"];

export const wave = (x, z, t) =>
  0.11 * Math.sin(0.35 * x + t * 1.1) + 0.08 * Math.sin(0.5 * z + t * 0.8 + 1.3) + 0.035 * Math.sin((x + z) * 0.9 + t * 1.7);

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function makeData(n) {
  const r = rng(42);
  return Array.from({ length: n }, (_, i) => {
    const sub = i % 2 === 0;
    const z = sub ? 3.5 - Math.pow(r(), 0.9) * 30 : -3 - Math.pow((i + r()) / n, 1.15) * 115;
    return {
      x: sub ? (r() - 0.5) * (5 + (8 - z) * 0.95) : (r() - 0.5) * (10 + -z * 1.25), z, depth: sub ? -(0.7 + r() * 3.6) : 0,
      shape: r() < 0.62 ? 0 : 1, tint: TINTS[Math.floor(r() * TINTS.length)],
      phase: r() * 10, scale: 0.85 + r() * 0.45, yaw: r() * Math.PI * 2,
    };
  });
}

export const haloTexture = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,230,200,0.9)"); grad.addColorStop(0.35, "rgba(255,200,160,0.35)"); grad.addColorStop(1, "rgba(255,200,160,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
})();

const haloMat = new SpriteMaterial({ map: haloTexture, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 });
const proxyMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const proxyGeo = new SphereGeometry(1, 8, 6);
const noRaycast = () => null;

export default function Bottles() {
  const tier = useTier();
  const mode = useStore((s) => s.oceanMode);
  const selection = useStore((s) => s.selection);
  const reduced = useStore((s) => s.prefs.reducedMotion);
  const count = tier === "high" ? 72 : 36;
  const data = useMemo(() => makeData(count), [count]);
  const geos = useMemo(() => [buildBottle(0, tier === "high" ? 22 : 12), buildBottle(1, tier === "high" ? 22 : 12)], [tier]);
  const groups = useMemo(() => [0, 1].map((s) => data.map((d, i) => (d.shape === s ? i : -1)).filter((i) => i >= 0)), [data]);
  const local = useMemo(() => data.map((d, i) => groups[d.shape].indexOf(i)), [data, groups]);
  const glass = [useRef(), useRef()], paper = [useRef(), useRef()], cork = [useRef(), useRef()], twine = [useRef(), useRef()];
  const proxy = useRef();
  const tmp = useMemo(() => ({ m: new Matrix4(), q: new Quaternion(), e: new Euler(0, 0, 0, "YXZ"), p: new Vector3(), s: new Vector3(), zero: new Matrix4().makeScale(0, 0, 0) }), []);
  const interactive = mode === "explore";

  useEffect(() => {
    [0, 1].forEach((s) => {
      const g = glass[s].current; if (!g) return;
      groups[s].forEach((gi, li) => g.setColorAt(li, new Color(data[gi].tint)));
      if (g.instanceColor) g.instanceColor.needsUpdate = true;
    });
    runtime.positions = data.map(() => new Vector3());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, groups]);

  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime * (reduced ? 0.35 : 1);
    const { m, q, e, p, s, zero } = tmp;
    data.forEach((d, i) => {
      const x = d.x + Math.sin(t * 0.05 + d.phase) * 0.8;
      const z = d.z + Math.cos(t * 0.04 + d.phase) * 0.5;
      let y;
      if (d.depth) {
        y = d.depth + Math.sin(t * 0.45 + d.phase) * 0.18;
        e.set(Math.sin(t * 0.21 + d.phase) * 0.35, d.yaw + t * 0.03, Math.PI / 2 - 0.55 + Math.sin(t * 0.33 + d.phase) * 0.3);
      } else {
        y = wave(x, z, t) + 0.05;
        const dx = wave(x + 0.5, z, t) - wave(x - 0.5, z, t), dz = wave(x, z + 0.5, t) - wave(x, z - 0.5, t);
        e.set(dz * 1.3 + Math.sin(t * 0.7 + d.phase) * 0.05, d.yaw + Math.sin(t * 0.08 + d.phase) * 0.4, Math.PI / 2 - 0.14 + dx * 1.3 + Math.sin(t * 0.9 + d.phase) * 0.07);
      }
      q.setFromEuler(e);
      p.set(x, y, z);
      if (runtime.positions[i]) runtime.positions[i].copy(p);
      const hov = runtime.hover === i ? 1.06 : 1;
      s.setScalar(d.scale * hov);
      m.compose(p, q, s);
      const hidden = selection && selection.index === i;
      const li = local[i], sh = d.shape;
      glass[sh].current?.setMatrixAt(li, hidden ? zero : m);
      const far = camera.position.distanceTo(p) > 75;
      paper[sh].current?.setMatrixAt(li, hidden || far ? zero : m);
      cork[sh].current?.setMatrixAt(li, hidden || far ? zero : m);
      twine[sh].current?.setMatrixAt(li, hidden || far ? zero : m);
      s.setScalar(Math.max(1.1, 0.9 + camera.position.distanceTo(p) * 0.035));
      m.compose(p, q.identity(), s);
      proxy.current?.setMatrixAt(i, hidden ? zero : m);
    });
    [glass, paper, cork, twine].forEach((arr) => arr.forEach((r) => r.current && (r.current.instanceMatrix.needsUpdate = true)));
    if (proxy.current) { proxy.current.instanceMatrix.needsUpdate = true; proxy.current.computeBoundingSphere(); }
  });

  const onOver = (e) => { if (!interactive) return; e.stopPropagation(); runtime.hover = e.instanceId; document.body.style.cursor = "pointer"; };
  const onOut = () => { runtime.hover = -1; document.body.style.cursor = ""; };
  const onClick = (e) => {
    if (!interactive || e.delta > 8 || useStore.getState().selection) return;
    e.stopPropagation();
    const i = e.instanceId;
    runtime.flash = { idx: i, t: lastClock.t };
    runtime.hover = -1; document.body.style.cursor = "";
    sound.play("clink");
    sound.play("select");
    useStore.getState().selectBottle(i, runtime.positions[i].clone());
  };

  return (
    <>
      <ClockTap />
      <Ripple />
      {interactive && <HoverLabel />}
      {[0, 1].map((s) => (
        <group key={`${s}-${count}-${tier}`}>
          <instancedMesh ref={paper[s]} args={[geos[s].paper, paperMat, groups[s].length]} frustumCulled={false} />
          <instancedMesh ref={twine[s]} args={[geos[s].twine, twineMat, groups[s].length]} frustumCulled={false} />
          <instancedMesh ref={cork[s]} args={[geos[s].cork, corkMat, groups[s].length]} frustumCulled={false} />
          <instancedMesh ref={glass[s]} args={[geos[s].glass, glassMat, groups[s].length]} frustumCulled={false} renderOrder={2} />
        </group>
      ))}
      <instancedMesh
        key={`proxy-${count}`} ref={proxy} args={[proxyGeo, proxyMat, count]}
        raycast={interactive ? InstancedMesh.prototype.raycast : noRaycast}
        onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}
      />
    </>
  );
}

const lastClock = { t: 0 };
const rippleMats = [0, 1, 2].map(() => new MeshBasicMaterial({ color: "#eaf8ff", transparent: true, opacity: 0, side: DoubleSide, depthWrite: false }));
const rippleGeo = new RingGeometry(0.46, 0.5, 64);
function Ripple() {
  const refs = [useRef(), useRef(), useRef()];
  const center = useMemo(() => new Vector3(), []);
  const lastT = useRef(-1);
  useFrame(({ clock }) => {
    const f = runtime.flash, age = clock.elapsedTime - f.t;
    const active = f.idx >= 0 && age >= 0 && age < 2 && runtime.positions[f.idx];
    if (active && lastT.current !== f.t) { lastT.current = f.t; center.copy(runtime.positions[f.idx]); }
    const surface = center.y > -0.35;
    const cam = runtime.underCam;
    refs.forEach((r, i) => {
      const m = r.current; if (!m) return;
      const k = age - i * 0.28;
      if (!active || k < 0) { rippleMats[i].opacity = 0; return; }
      m.position.set(center.x, surface ? 0.03 : center.y, center.z);
      if (surface) m.rotation.set(-Math.PI / 2, 0, 0);
      else if (cam) m.quaternion.copy(cam.quaternion);
      m.scale.setScalar(0.5 + k * (surface ? 2.6 : 1.8));
      rippleMats[i].opacity = Math.max(0, 0.6 * (1 - k / 1.4));
    });
  });
  return refs.map((r, i) => <mesh key={i} ref={r} geometry={rippleGeo} material={rippleMats[i]} renderOrder={4} frustumCulled={false} />);
}
function HoverLabel() {
  const [idx, setIdx] = useState(-1);
  const ref = useRef();
  useFrame(() => {
    if (runtime.hover !== idx) setIdx(runtime.hover);
    if (ref.current && idx >= 0 && runtime.positions[idx]) { ref.current.position.copy(runtime.positions[idx]); ref.current.position.y += 0.6; }
  });
  if (idx < 0) return null;
  return (
    <group ref={ref}>
      <Html center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <div className="glass whitespace-nowrap rounded-full px-4 py-2 text-xs text-[#F8F5EF] tracking-wide" data-testid="bottle-hover-label">A letter is waiting for you</div>
      </Html>
    </group>
  );
}
function ClockTap() {
  useFrame(({ clock }) => { lastClock.t = clock.elapsedTime; });
  return null;
}
